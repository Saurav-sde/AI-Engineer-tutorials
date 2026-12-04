import OpenAI from 'openai'
import 'dotenv/config'

const client = new OpenAI({
    apiKey: process.env['OPENAI_API_KEY']
});

type Message = {
    role: 'user' | 'assistant' | 'system' | 'developer',
    content: string
}

const system_msg : Message = {
    role: 'system',
    content: 'You are a brand manager who suggests name for my company. Name should be in one word. Suggest five name'
}

const prompt:string = "Suggest a name for my clothing company";
const user_msg: Message = {
    role: 'user',
    content: prompt
};

const messages: Message[] = [system_msg, user_msg];

const response = await client.responses.create({
    model: 'gpt-5.4',
    input: messages,
    temperature: 2
});

console.log(response.output_text);