import { OpenAI } from "openai";
import 'dotenv/config';
import { QdrantClient } from "@qdrant/js-client-rest";
import fs from 'node:fs/promises';


const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// STEP 1:- Create Client of Qdrant
const QDRANT_URL = process.env.QDRANT_URL;
const QDRANT_API_KEY = process.env.QDRANT_API_KEY;

if(!QDRANT_URL)
    throw new Error('Qdrant ka url kaha hai bhai');

if(!QDRANT_API_KEY)
    throw new Error('Qdrant ka api key kaha hai bhai');


const qdrantClient = new QdrantClient({
    url: QDRANT_URL,
    apiKey: QDRANT_API_KEY
});


// STEP 2:- Create Collection in Qdrant
const COLLECTION_NAME = 'knowledge';
const EMBEDDING_SIZE = 384;

if(await qdrantClient.collectionExists(COLLECTION_NAME)) {
    console.log(`Deleting Existing Collection: ${COLLECTION_NAME}`);
    await qdrantClient.deleteCollection(COLLECTION_NAME);
}

await qdrantClient.createCollection(COLLECTION_NAME, {
    vectors: {
        size: EMBEDDING_SIZE,
        distance: 'Cosine'
    }
});


// STEP 3:- Load our knowledge and create embeddings of the knowledge
const data = await fs.readFile('knowledge.txt', 'utf-8');
const documents: string[] = data.split('.').filter(s => s.trim() !== '');
console.log('Documents: ', documents);

const createEmbedding = async (text: string) => {
    const response = await client.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
        encoding_format: "float",
        dimensions: 384,
    });

    const embeddingData = response.data[0]?.embedding;

    if(!embeddingData) {
        throw new Error("No embedding data returned from the API.");
    }

    return embeddingData;
}

const createDocumentsEmbedding = async(documents: string[]) => {
    const embeddings: number[][] = [];
    for (const d of documents) {
        const res = await createEmbedding(d);
        embeddings.push(res);
    }

    return embeddings;
}

const documentEmbeddings: number[][] = await createDocumentsEmbedding(documents);


// STEP 4: Generate Qdrant points and store in Qdrant 
const points = documentEmbeddings.map((doc, idx) => ({
    id: idx + 1,
    vector: doc,
    payload: {
        'text': documents[idx]
    }
}));

await qdrantClient.upsert(
    COLLECTION_NAME,
    {points}
);

console.log('uploaded to Qdrant');


// STEP 5: Search Qdrant 
const search = async(query: string, topK:number=3) => {

    // convert the question in embedding
    const queryEmbedding = await createEmbedding(query);

    // search Qdrant for similar points
    const results = await qdrantClient.query(COLLECTION_NAME, {
        query: queryEmbedding,
        with_payload: true,
        limit: topK
    });

    return results;
}


// STEP 6: Ask the LLM
const askLLM = async(question: string, context: any) => {
    const prompt = `
        Answer the questions using only the information provided below.
        Context: ${context}
        Question: ${question}

        If the answer is not present in the context, say: "i don't know based on the provided information"
    `

    const response = await client.responses.create({
        model: 'gpt-5.4',
        input: prompt
    });

    return response.output_text;
}


const userQuery = "How many vacations do i get?";
const results = await search(userQuery);
console.log("search results: \n");
let context: string = '';

for (const result of results.points) {
    console.log(`Score: ${result.score}`);
    console.log(`Payload: ${result.payload?.text}`);
    context += `\n${result.payload?.text}`;
}

const ans = await askLLM(userQuery, context);
console.log('\nFinal Ans: ', ans);


/*
    Qdrant API Docs:- https://api.qdrant.tech/api-reference
*/