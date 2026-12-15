import {OpenAI} from "openai";
import "dotenv/config";

const client: OpenAI = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});


const stream = await client.responses.create({
    model: "gpt-5.4",
    input: [
        {
            role: "user",
            content: "Write a poem about the beauty of nature.",
        }
    ],
    stream: true
});

for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
        process.stdout.write(event.delta);
    }
    else if (event.type === "response.completed") {
        console.log("\nResponse completed.");
    }
    else if (event.type === "error") {
        console.error("\nError:", event.message);
    }
}   
