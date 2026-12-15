import {OpenAI} from "openai";
import "dotenv/config";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};


// STEP1 : Create a Knowledge Base
const knowledgeBase = {
    age: 21,
    name: "Saurav Kumar",
    email: "saurav.kumar@example.com",
    salary: 50000,
}


// STEP2: create embedding for the knowledge base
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

const createKnowledgeBaseEmbeddings = async () => {
    const embeddings: Record<string, number[]> = {};
    for (const key in knowledgeBase) {
        const value = knowledgeBase[key as keyof typeof knowledgeBase];
        embeddings[key] = await createEmbedding(`${key}: ${value}`);
    }
    return embeddings;
}

// store the embeddings in a variable
const knowledgeBaseEmbeddings: Record<string, number[]> = await createKnowledgeBaseEmbeddings();

// a function to calculate cosine similarity between two vectors
const cosineSimilarity = (vecA: number[], vecB: number[]): number => {
    const dotProduct = vecA.reduce((sum, a, idx) => sum + a * (vecB[idx] ?? 0), 0);
    const normA = Math.hypot(...vecA);
    const normB = Math.hypot(...vecB);
    return dotProduct / (normA * normB);
};

// Step3: Create a function to retrieve most similar information from the knowledge base using embeddings
const retrieveInformationUsingEmbeddings = async (userQuery: string) => {
    const queryEmbedding = await createEmbedding(userQuery);

    // compare the query embedding with each knowledge base embedding and find the most similar one
    let mostSimilarKey: string | null = null;
    let highestSimilarity = -1;

    for (const [key, embedding] of Object.entries(knowledgeBaseEmbeddings)) {
        const similarity = cosineSimilarity(queryEmbedding, embedding);
        if (similarity > highestSimilarity) {
            highestSimilarity = similarity;
            mostSimilarKey = key;
        }
    }

    return mostSimilarKey;
};

// Step4: Create a function to ask llm
const sys_msg: Message = {
    role: "system",
    content: "You are a helpful assistant that provides information based on the knowledge base.",
}

const askLLM = async (userQuery: Message) => {
    const mostSimilarKey = await retrieveInformationUsingEmbeddings(userQuery.content);

    const mostSimilarContent: string = mostSimilarKey
        ? `${mostSimilarKey}: ${knowledgeBase[mostSimilarKey as keyof typeof knowledgeBase]}`
        : "content not found in the knowledge base";

    const messages: Message[] = [
        sys_msg,
        {
            role: 'assistant',
            content: mostSimilarContent
        },
        userQuery
    ];

    const response = await client.responses.create({
        model: "gpt-5.4",
        input: messages
    });
    return response.output_text;
}

const user_query1: Message = {
    role: "user",
    content: "mera naam kya hai?",
}

const user_query2: Message = {
    role: "user",
    content: "can you tell how many years old I am",
}

const res1 = await askLLM(user_query1);
console.log("Response 1: ", res1);

const res2 = await askLLM(user_query2);
console.log("Response 2: ", res2);

