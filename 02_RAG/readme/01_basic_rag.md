# 01 – Basic RAG (Keyword Matching)

**File:** `src/01_basic_rag.ts`

## Idea

The simplest possible RAG: keep a small knowledge base, check whether the user's question **contains a key word**, and if it does, pass that fact to the LLM.

## Flow

```
Knowledge Base (JS object)
   { age, name, email, salary }
            │
User Query ─┤  "What is my name and age?"
            ▼
   lowercase query → does it include "age"? "name"? "email"? "salary"?
            │
            ▼
   Retrieved: "age: 21, name: Saurav Kumar"
            │
            ▼
   [system msg] + [user query] + [retrieved info] ──► LLM ──► Answer
```

### Step 1: Create the knowledge base
A plain object of key → value facts.

### Step 2: Retrieve
```ts
if (lowerCaseQuery.includes(k.toLowerCase())) return `${k}: ${value}`;
```
For each key, check whether that exact word appears in the query.

### Step 3: Augment and generate
Send the system prompt, the user query and the retrieved text to the LLM together.

### Step 4: Print the answer

## Why it's useful
- No extra API calls (retrieval is free and instant)
- Easy to understand, so it shows the **core RAG loop** clearly: retrieve → augment → generate

## Problems ❌

### 1. It matches words, not meaning (the big one)
| Query | Contains a key? | Result |
|-------|-----------------|--------|
| "What is my name and age?" | `name`, `age` ✅ | Works |
| "can you tell how many years old I am" | none ❌ | **Fails**: "years old" means *age*, but the word `age` isn't there |
| "mera naam kya hai?" | none ❌ | **Fails**: Hinglish for "what is my name" |
| "How much do I earn?" | none ❌ | **Fails**: "earn" means *salary* |

People ask the same thing in many different ways (synonyms, paraphrases, other languages). Keyword matching only works when the user happens to use the exact same word as the key.

### 2. False matches on substrings
`includes()` matches substrings, so a query containing "pAGE" or "mANAGEr" matches `age`. It doesn't understand words at all.

### 3. A bug in the code
```ts
const result = Object.keys(knowledgeBase).map(k => { if (...) return ...; });
if (result.length > 0) ...
```
`map` returns `undefined` for keys that don't match, so `result.length` is **always 4** and `"Information not found"` is never returned. The joined string also looks like `", name: Saurav Kumar, , "`. Use `.filter()` (or `.filter(Boolean)` after the map) instead.

### 4. Doesn't scale to real documents
Real knowledge is paragraphs of text (policies, docs, PDFs), not neat `key: value` pairs. You can't pick out a "keyword" for every sentence by hand.

## How the next strategy fixes it ➡️

**[02 – Embeddings](./02_embedding.md)** compares meaning instead of exact words.

An embedding model turns text into a list of numbers (a vector) where **similar meanings end up close together**. So "how many years old am I" ends up close to `age: 21` even though the word "age" never appears. "mera naam kya hai?" also ends up close to `name: Saurav Kumar`.
