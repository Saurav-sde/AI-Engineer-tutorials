# Function Calling (Tool Calling) — Step-by-Step Notes

Based on the official OpenAI function calling docs. Examples use TypeScript, the `openai` SDK, the Responses API and `gpt-5.4`.

---

# Part 1: The idea behind function calling

### The problem
A model only knows its training data. It can't:
- know today's weather,
- look up a user in your database,
- send an email or issue a refund.

### The solution
You tell the model: *"These functions exist. If you need one, ask me and I'll run it."*

**The most important point: the model never runs your code.** It only sends back a structured request, such as "please call `get_weather` with `{ location: "Paris" }`". **Your code** runs the function and sends the result back. Then the model writes the final answer.

Think of the model as a manager who can't use a computer, and of your code as the assistant who can:

```
Manager (model): "I need the weather in Paris. Run get_weather('Paris') for me."
Assistant (your code): *runs it* → "It's 25°C."
Manager (model): "Tell the customer: The weather in Paris is 25°C."
```

---

# Part 2: Vocabulary

| Term | Meaning | Who creates it |
|---|---|---|
| **Tool / function** | A description of an ability you offer (name, purpose, parameters) | **You** |
| **Tool call** (`function_call`) | The model asking to use a tool, with arguments | **Model** |
| **Tool call output** (`function_call_output`) | The result after you ran the function | **You** |
| **`call_id`** | An ID that links each output to the call it answers | Model creates it, you echo it back |

**Function vs tool:** "tool" is the general word. A **function** is one kind of tool, defined with a JSON schema. There are also **custom tools**, which take free text (Part 11), and **built-in tools** (web search, code interpreter and so on) that OpenAI runs for you.

---

# Part 3: The 5-step flow

```
 YOUR APP                                   OPENAI MODEL
 ────────                                   ────────────
 1. Send: user prompt + tool list  ───────►
                                   ◄──────── 2. Reply: function_call
                                                (name + JSON arguments + call_id)
 3. Parse the arguments and run
    your real function
 4. Send: whole history +          ───────►
    function_call_output (same call_id)
                                   ◄──────── 5. Final text answer
                                                (or MORE tool calls → back to step 3)
```

Note that this is **two (or more) API requests**, not one. The model has no memory between requests, so in step 4 you send the **whole conversation**: the user message, the model's function call and your output.

---

# Part 4: Step 1, defining a tool

A tool definition is a JSON object:

```ts
const tools: OpenAI.Responses.Tool[] = [
  {
    type: "function",                 // always "function" for function tools
    name: "get_weather",              // what the model will call
    description: "Get the current weather for a city. Use this whenever the user asks about weather or temperature.",
    parameters: {                     // JSON Schema for the arguments
      type: "object",
      properties: {
        location: {
          type: "string",
          description: "City and country, e.g. 'Paris, France'",
        },
        units: {
          type: "string",
          enum: ["celsius", "fahrenheit"],   // model can ONLY pick one of these
          description: "Temperature units",
        },
      },
      required: ["location", "units"],
      additionalProperties: false,
    },
    strict: true,                     // force the model to follow the schema exactly
  },
];
```

What each field does:
- **`name`**: the identifier your code switches on later.
- **`description`**: the model reads this to decide **when** to use the tool, so write it like instructions.
- **`parameters`**: standard [JSON Schema](https://json-schema.org/). Each property's `description` tells the model **how** to fill it.
- **`enum`**: limits a value to a fixed set, which prevents invalid input.
- **`strict: true`**: guarantees the arguments match your schema (Part 8).

> Under the hood, tool definitions are added to the system prompt, so they **cost input tokens** on every request. Keep them clear but not wordy.

---

# Part 5: A complete working example

This version uses a fake weather function so you don't need a real weather API:

```ts
import OpenAI from "openai";
import "dotenv/config";
import { toResponseInputItems } from "openai/lib/responses/ResponseInputItems";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ───────── STEP 1: describe the tool to the model ─────────
const tools: OpenAI.Responses.Tool[] = [
  {
    type: "function",
    name: "get_weather",
    description: "Get the current weather for a city.",
    parameters: {
      type: "object",
      properties: {
        location: { type: "string", description: "City and country, e.g. 'Paris, France'" },
      },
      required: ["location"],
      additionalProperties: false,
    },
    strict: true,
  },
];

// The REAL function (your code). The model never sees this, only the description above.
function getWeather(location: string) {
  const fakeDb: Record<string, number> = { "Paris, France": 18, "Delhi, India": 32 };
  return { location, temperature_c: fakeDb[location] ?? 25 };
}

// The conversation history. It grows over time.
const input: OpenAI.Responses.ResponseInput = [
  { role: "user", content: "What's the weather in Paris?" },
];

// ───────── STEP 2: first request, with the tools attached ─────────
let response = await client.responses.create({
  model: "gpt-5.4",
  tools,
  input,
});

console.log("Model output #1:", JSON.stringify(response.output, null, 2));

// Save what the model said (including its function_call) into the history
input.push(...toResponseInputItems(response.output));

// ───────── STEP 3: run each function the model asked for ─────────
for (const item of response.output) {
  if (item.type !== "function_call") continue;

  if (item.name === "get_weather") {
    const args = JSON.parse(item.arguments);        // arguments arrive as a JSON STRING
    const result = getWeather(args.location);

    // ───────── STEP 4: add the result, linked by call_id ─────────
    input.push({
      type: "function_call_output",
      call_id: item.call_id,
      output: JSON.stringify(result),               // output must be a string
    });
  }
}

// ───────── STEP 5: second request, so the model can write the answer ─────────
response = await client.responses.create({
  model: "gpt-5.4",
  tools,
  input,
});

console.log("Final answer:", response.output_text);
```

### What you'll see after step 2
`response.output` contains something like this:

```json
[
  {
    "type": "function_call",
    "id": "fc_123",
    "call_id": "call_abc",
    "name": "get_weather",
    "arguments": "{\"location\":\"Paris, France\"}"
  }
]
```

Points to note:
- `arguments` is a **string**, not an object, so you must `JSON.parse` it.
- There is no `output_text` yet. The model is waiting for your result.
- The model turned "Paris" into "Paris, France" because the description told it the format.

### What the `input` array looks like before step 5
```
[
  { role: "user", content: "What's the weather in Paris?" },     ← you
  { type: "function_call", call_id: "call_abc", ... },           ← model
  { type: "function_call_output", call_id: "call_abc",
    output: "{\"location\":\"Paris, France\",\"temperature_c\":18}" }  ← you
]
```
The final answer will be something like *"It's currently 18°C in Paris."*

> ⚠️ **Why push `response.output` back?** For reasoning models such as gpt-5.x, the output also contains **reasoning items**, and they must be sent back along with the tool outputs. `toResponseInputItems` handles this. If you skip it, you'll get errors or worse answers.

> Note: a simple `Message` type (`role` + `content`) can't hold `function_call` items. Use `OpenAI.Responses.ResponseInput` for the history instead.

---

# Part 6: Several tool calls and a dispatcher

A single response can contain **zero, one or several** function calls. For example, "Weather in Paris and Delhi?" may produce two `get_weather` calls at once. This is **parallel function calling**.

**Rule: if you continue the conversation, return one output for every `call_id`.**

Once you have several tools, an `if` chain becomes messy. Use a **dispatcher**, a map from tool name to function:

```ts
const toolImplementations: Record<string, (args: any) => unknown> = {
  get_weather: (args) => getWeather(args.location),
  send_email:  (args) => ({ status: "sent", to: args.to }),
};

async function callFunction(name: string, args: unknown) {
  const fn = toolImplementations[name];
  if (!fn) return { error: `Unknown function: ${name}` };
  try {
    return await fn(args);
  } catch (err) {
    // Send the error back to the model instead of crashing; it can often recover
    return { error: String(err) };
  }
}

for (const item of response.output) {
  if (item.type !== "function_call") continue;
  const result = await callFunction(item.name, JSON.parse(item.arguments));
  input.push({
    type: "function_call_output",
    call_id: item.call_id,
    output: JSON.stringify(result),
  });
}
```

**Formatting results:** the output is usually a **string**, in whatever format you like (JSON, plain text, error codes). If a function returns nothing, such as `send_email`, send `"success"` or `"failed: reason"` so the model knows what happened.

To limit the model to **at most one** call per turn, set `parallel_tool_calls: false`.

---

# Part 7: The agent loop, with safety limits

Step 5 says *"final response (or more tool calls)"*. The model might call `search_flights`, look at the result, then call `book_flight`. So in real code you **loop** until the model stops asking for tools. This loop is the core of every "AI agent".

The docs say: **set a deadline and a maximum number of calls**, and stop if you hit either one.

```ts
const MAX_TOOL_CALLS = 10;
const DEADLINE = Date.now() + 60_000;   // 60 seconds for the whole task
let toolCallsUsed = 0;

while (true) {
  const response = await client.responses.create({ model: "gpt-5.4", tools, input });
  input.push(...toResponseInputItems(response.output));

  const calls = response.output.filter((i) => i.type === "function_call");

  // No tool calls → the model gave its final answer
  if (calls.length === 0) {
    console.log("Final:", response.output_text);
    break;
  }

  // Check the limits BEFORE running anything
  if (toolCallsUsed + calls.length > MAX_TOOL_CALLS) {
    console.log("Stopped: too many tool calls");
    break;
  }
  if (Date.now() > DEADLINE) {
    console.log("Stopped: deadline reached");
    break;
  }

  for (const call of calls) {
    toolCallsUsed++;
    const result = await callFunction(call.name, JSON.parse(call.arguments));
    input.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  }
}
```

Why the limits matter: without them, a confused model can loop forever, calling tools and spending your money.

---

# Part 8: Strict mode

`strict: true` means **the arguments are guaranteed to match your schema**, rather than "best effort". It uses the same mechanism as Structured Outputs.

**Two rules when strict is on:**
1. Every object needs `additionalProperties: false`.
2. **Every** property must be listed in `required`.

"But what if a field is optional?" Keep it in `required` and allow `null`:

```ts
units: {
  type: ["string", "null"],                  // string OR null
  enum: ["celsius", "fahrenheit", null],     // if you use enum, add null here too
  description: "Units. null means use the default.",
},
// ...
required: ["location", "units"],             // still required!
additionalProperties: false,
```

The model then sends `"units": null` when the user didn't specify units, and your code applies a default.

**If you leave `strict` out:** the Responses API tries to make your schema strict automatically and falls back to non-strict if it can't. Chat Completions is non-strict by default. **Recommendation: always set `strict: true` explicitly.**

---

# Part 9: `tool_choice`, controlling whether tools get called

| Value | Behaviour |
|---|---|
| `"auto"` (default) | Model decides: 0, 1 or many calls |
| `"required"` | Model **must** call at least one tool |
| `{ type: "function", name: "get_weather" }` | Model **must** call exactly this tool |
| `"none"` | Model can't call tools (as if you passed none) |
| `{ type: "allowed_tools", mode: "auto", tools: [...] }` | Only a subset of tools may be used this turn |

```ts
await client.responses.create({
  model: "gpt-5.4",
  tools,
  input,
  tool_choice: { type: "function", name: "get_weather" },
});
```

**Why `allowed_tools` exists:** you keep sending the *same* full `tools` list, which keeps [prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching.md) effective and cheaper, but restrict which tools may be used in this turn.

---

# Part 10: Best practices for designing tools

1. **Write descriptions as if for a new intern** (the "intern test"). Could a person use the function correctly with only the name, description and parameter descriptions? If not, add what's missing.
2. **Use enums and structure to rule out invalid states.**
   ❌ `toggle_light(on: boolean, off: boolean)` allows `on=true, off=true`.
   ✅ `set_light(state: "on" | "off")`
3. **Don't make the model fill in values you already know.**
   ❌ `submit_refund(order_id)` when your app already knows the order ID.
   ✅ `submit_refund()`, and your code adds the order ID. This is less error-prone and safer.
4. **Merge functions that are always called together.** If `query_location()` is always followed by `mark_location()`, make it one function.
5. **Keep the tool list small.** Aim for fewer than 20 tools. More tools means lower accuracy and more tokens.
6. **Use the system/developer prompt** to say *when* (and when not) to use each tool.

---

# Part 11: Advanced topics (learn these later)

**Streaming:** with `stream: true`, the arguments arrive in pieces:
```
response.output_item.added            → a function_call starts (name known, arguments "")
response.function_call_arguments.delta → '{"loc'  'ation":'  '"Paris"}'  ...
response.function_call_arguments.done  → full arguments string
```
You join the `delta`s into the full arguments string, the same way you join text when streaming normal responses. It's useful for UIs like "🔧 Calling get_weather…".

**Custom tools** (`type: "custom"`): the model sends **plain text** instead of JSON. That suits a `code_exec` tool, where wrapping code inside JSON would be awkward. The result arrives as a `custom_tool_call` with an `input` string.

**Grammars (Lark / regex):** these limit a custom tool's free text to an exact format. For example, a regex can force `"August 7th 2025 at 10AM"`. They're powerful but niche, so learn them last.

**Namespaces and tool search:** group tools by area (`crm`, `billing`), and use `defer_loading: true` plus `tool_search` so the model only loads tools when it needs them. This helps when you have dozens of tools.

---

# Summary

1. The model **never runs code**. It only asks, and your code runs the function.
2. Flow: **tools + prompt → function_call → you run it → send function_call_output (same `call_id`) → final answer**.
3. Always send the **full history**, including the model's own output items.
4. `arguments` is a JSON **string**, so parse it. `output` should be a string, so stringify it.
5. Loop until there are no more tool calls, **with a maximum call count and a deadline**.
6. Use `strict: true`, put every field in `required`, and allow `null` for optional fields.

---

# Practice exercises (easiest first)

1. Run the Part 5 example. Print `response.output` after the first call and find the `call_id`.
2. Ask "Weather in Paris and Delhi?" and watch it make **two** parallel calls.
3. Add an optional `units` parameter using the strict-mode `null` pattern.
4. Add a second tool, `get_time(timezone)`, and switch to the dispatcher from Part 6.
5. Build the agent loop from Part 7 with a calculator tool, then ask a multi-step maths question.
6. Try `tool_choice: "none"` and `"required"` and compare the behaviour.
