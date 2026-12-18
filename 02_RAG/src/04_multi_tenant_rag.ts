import {OpenAI} from 'openai';
import 'dotenv/config';
import {QdrantClient} from '@qdrant/js-client-rest';
import fs from 'node:fs/promises';


const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const QDRANT_URL = process.env.QDRANT_URL;
const QDRANT_API_KEY = process.env.QDRANT_API_KEY;

if(!OPENAI_API_KEY || !QDRANT_API_KEY || !QDRANT_URL)
    throw new Error("API key kaha hai bhai");

const OpenAI_Client = new OpenAI({
    apiKey: OPENAI_API_KEY
});


const Qdrant_Client = new QdrantClient({
    url: QDRANT_URL,
    apiKey: QDRANT_API_KEY
});
console.log('Connected to QDRANT client');


// Create QDRANT Collection
const COLLECTION_NAME = 'knowledge';
const EMBEDDING_SIZE = 384;

if(await Qdrant_Client.collectionExists(COLLECTION_NAME)) {
    console.log(`Deleting Existing Collection: ${COLLECTION_NAME}`);
    await Qdrant_Client.deleteCollection(COLLECTION_NAME);
}

await Qdrant_Client.createCollection(COLLECTION_NAME, {
    vectors: {
        size: EMBEDDING_SIZE,
        distance: 'Cosine'
    }
});

await Qdrant_Client.createPayloadIndex(COLLECTION_NAME, {
    field_name: 'category',
    field_schema: {
        type: 'keyword',
        is_tenant: true
    }
});



// Load Our Knowledge
const data = await fs.readFile('knowledge.json', 'utf-8');
type KnowledgeItem = {
    text: string;
    category: string;
    is_active: boolean;
};

const knowledge: KnowledgeItem[] = JSON.parse(data);
console.log(`Loaded ${knowledge.length} items from knowledge.json`);


// Create Embeddings of the knowledge
const createEmbedding = async(text: string) => {
    const response = await OpenAI_Client.embeddings.create({
        model: 'text-embedding-3-small',
        input: text,
        encoding_format: "float",
        dimensions: 384
    });

    const embeddingData = response.data[0]?.embedding;

    if(!embeddingData)
        throw new Error("No embedding data returned from the API");

    return embeddingData;
}


const createKnowledgeEmbedding = async(documents: KnowledgeItem[]) => {
    const embeddings: number[][] = [];
    for (const d of documents) {
        const res = await createEmbedding(d.text);
        embeddings.push(res);
    }

    return embeddings;
}

const knowledgeEmbeddings: number[][] = await createKnowledgeEmbedding(knowledge);

// store Qdrant points in the DB
const points = knowledgeEmbeddings.map((doc, idx) => ({
    id: idx+1,
    vector: doc,
    payload: {
        text: knowledge[idx]?.text,
        category: knowledge[idx]?.category,
        is_active: knowledge[idx]?.is_active
    }
}));

await Qdrant_Client.upsert(
    COLLECTION_NAME,
    {points}
);

// Search in Qdrant
const searchWithFilter = async(query: string,queryFilter:any=null ,topK:number=3) => {

    const queryEmbedding = await createEmbedding(query);

    const results = await Qdrant_Client.query(COLLECTION_NAME, {
        query: queryEmbedding,
        with_payload: true,
        limit: topK,
        filter: queryFilter
    });

    return results;
}

// filter condition to apply only on reimbursement
const leaveFilter = {
    must: [{
        key: 'category',
        match: {
            value: "leave"
        }
    }]
};


// Ask the LLM
const askLLM = async(question: string, context: any) => {
    const prompt = `
        Answer the question using onlyu the information provided below.
        Context: ${context}
        Question: ${question}

        If the answer is not present in the context, say: "I don't know based on the provided information"
    `

    const response = await OpenAI_Client.responses.create({
        model: 'gpt-5.4',
        input: prompt
    });

    return response.output_text;
}


const userQuery = 'How many vacations do i get? ';
const results = await searchWithFilter(userQuery, leaveFilter);
let context: string = '';
for (const result of results.points) {
    console.log(`Score: ${result.score}`);
    console.log(`Payload: ${result.payload?.text}`);
    context += `\n${result.payload?.text}`;
}


const ans = await askLLM(userQuery, context);
console.log('\nFinal Ans: ', ans);