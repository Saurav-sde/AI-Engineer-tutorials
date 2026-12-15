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

// STEP2 : Create a function to retrieve information from the knowledge base
const retrieveInformation = (userQuery: string) => {
    // Convert the user query to lowercase for case-insensitive matching
    const lowerCaseQuery = userQuery.toLowerCase();

    // Check if the user query matches any key in the knowledge base
    const result = Object.keys(knowledgeBase).map(
        (k) =>  {
            if(lowerCaseQuery.includes(k.toLowerCase()))
                return `${k}: ${knowledgeBase[k as keyof typeof knowledgeBase]}`;
        });

    if(result.length > 0) {
        return result.join(", ");
    }

    return "Information not found";
}

// STEP3 : Create a function to ask the LLM with the retrieved information
const sys_msg: Message = {
    role: "system",
    content: "You are a helpful assistant that provides information based on the knowledge base.",
}
    
const askLLM = async (userQuery: Message) => {
    const retrievedInfo = retrieveInformation(userQuery.content);
    const messages: Message[] = [
        sys_msg,
        userQuery,
        {
            role: "assistant",
            content: retrievedInfo,
        },
    ];
    const response = await client.responses.create({
        model: "gpt-5.4",
        input: messages
    });
    return response.output_text;
}

const user_query1: Message = {
    role: "user",
    content: "What is my name and age?",
}

const user_query2: Message = {
    role: "user",
    content: "can you tell how many years old I am",
}

const res1 = await askLLM(user_query1);
console.log("Response 1: ", res1);

const res2 = await askLLM(user_query2);
console.log("Response 2: ", res2);