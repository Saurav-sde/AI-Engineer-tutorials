import OpenAI from "openai";
import "dotenv/config";
import { zodTextFormat } from "openai/helpers/zod.mjs";
import {z} from 'zod';
import { toResponseInputItems } from "openai/lib/responses/ResponseInputItems.mjs";


const client:OpenAI = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});



// STEP 1: Define the tool 
const tools: OpenAI.Responses.Tool[] = [
    {
        type: "function",
        name: "get_current_weather",
        description: "Get the current weather for a city. Use this whenever the user asks about the weather or tempeature",
        parameters: {
            type: "object",
            properties: {
                location: {
                    type: "string", 
                    description: "The city, state and country, e.g. San Francisco, CA, Delhi",
                },
                units: {
                    type: "string",
                    enum: ["celsius", "fahrenheit"],
                    description: "The unit of temperature to return. Either celsius or fahrenheit."
                },
            },
            required: ["location", "units"],
            additionalProperties: false,
        },
        strict: true
    }
]


// The REAL function (our code) that will be called by the model when it wants to get the current weather
// The model never calls this function directly, it only calls the tool defined above. The tool then calls this function.
function getCurrentWeather(location: string, units: "celsius" | "fahrenheit") {
    const fakeDB: Record<string, {celsius: number, fahrenheit: number}> = {
        "San Francisco, CA": { celsius: 15, fahrenheit: 59 },
        "Delhi, India": { celsius: 30, fahrenheit: 86 },
        "New York, NY": { celsius: 10, fahrenheit: 50 },
    };

    const weather = fakeDB[location];
    if (!weather) {
        throw new Error(`No weather data found for location: ${location}`);
    }

    if (units === "celsius") {
        return weather.celsius;
    } else {
        return weather.fahrenheit;
    }
}


const input: OpenAI.Responses.ResponseInput = [
    {
        role: 'user',
        content: 'What is the current weather in Delhi, India in celsius?'
    }
]



// STEP 2: Call the model with the tool schema and input
const response = await client.responses.create({
    model: 'gpt-5.4',
    input: input,
    tools: tools
});
console.log("Model Output #1: ", JSON.stringify(response.output, null, 2));

// Save what the model said (including its function_call) into the history
input.push(...toResponseInputItems(response.output));


// STEP 3: Run each function call that the model made, and save the results into the history
for(const item of response.output)  {
    if(item.type !== "function_call") 
        continue;

    // Process the function call and save the result
    if(item.name === 'get_current_weather') {
        const args = JSON.parse(item.arguments);
        const result = getCurrentWeather(args.location, args.units);

        // Save the result into the history along with the call_id 
        input.push({
            type: "function_call_output",
            call_id: item.call_id,
            output: JSON.stringify(result)
        });
    }
}


// STEP 4: Call the model again with the updated history, so it can see the results of its function calls
const response2 = await client.responses.create({
    model: 'gpt-5.4',
    tools,
    input
});


console.log("Final answer from model: ", response2.output_text);