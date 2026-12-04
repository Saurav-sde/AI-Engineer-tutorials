import OpenAI from "openai";
import "dotenv/config";
import { zodTextFormat } from "openai/helpers/zod.mjs";
import {z} from 'zod';

const client:OpenAI = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

type Message = {
    role: 'user' | 'system' | 'assistant' | 'developer',
    content: string
};

const CalendarEvent = z.object({
    name: z.string(),
    date: z.string(),
    participants: z.array(z.string())
})

const sys_msg: Message = {
    role: 'system',
    content: 'Extract the event information'
};

const prompt: string  = 'Me and My friends are going to watch a movie in cinema hall this sunday';
const user_msg: Message = {
    role: 'user',
    content: prompt
}

const messages: Message[] = [sys_msg, user_msg]

const response1 = await client.responses.create({
    model: 'gpt-5.4',
    input: messages,
    text: {
        format: zodTextFormat(CalendarEvent, "event")
    }
});
console.log(response1.output_text)

const response2 = await client.responses.parse({
    model: 'gpt-5.4',
    input: messages,
    text: {
        format: zodTextFormat(CalendarEvent, "event")
    }
});

const event = response2.output_parsed;
console.log(event);

/*
response1 = {"name":"Watch a movie","date":"this sunday","participants":["Me","My friends"]}

response2 = {
  name: 'Watch a movie',
  date: 'this Sunday',
  participants: [ 'Me', 'My friends' ]
}
*/