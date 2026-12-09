import OpenAI from "openai";
import dotenv from "dotenv";
dotenv.config();


const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

export type Message = {
    role: 'user' | 'assistant' | 'system' | 'developer',
    content: string
}

export default client;