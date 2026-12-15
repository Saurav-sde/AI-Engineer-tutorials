# 02 – RAG with Embeddings (Semantic Search)

**File:** `src/02_embedding.ts`

## The problem from stage 01
Keyword matching failed on "how many years old am I" because the word `age` wasn't in the question. We need to match on **meaning**, not exact words.

## Idea: embeddings

An **embedding** is a vector (array of numbers) that represents the *meaning* of a piece of text.

```
"age: 21"                      → [0.12, -0.03, 0.88, ... ]  (384 numbers)
"how many years old am I"      → [0.10, -0.01, 0.85, ... ]  ← close by!
"email: saurav@example.com"    → [-0.6,  0.44, 0.02, ... ]  ← far away
```

Texts with similar meaning get vectors that point in a similar **direction**. We measure that with **cosine similarity**:

```
cosine(A, B) = (A · B) / (|A| × |B|)

 1.0  → same direction (very similar meaning)
 0.0  → unrelated
-1.0  → opposite
```

## Flow

```
Knowledge Base
  ├─ "age: 21"            ──embed──► vecAge
  ├─ "name: Saurav Kumar" ──embed──► vecName
  ├─ "email: ..."         ──embed──► vecEmail
  └─ "salary: 50000"      ──embed──► vecSalary     (stored in a JS object in memory)

User Query "mera naam kya hai?" ──embed──► vecQuery

cosine(vecQuery, each vec) → pick the highest → "name: Saurav Kumar"
            │
            ▼
  [system] + [retrieved fact] + [user query] ──► LLM ──► Answer
```

### Step 1: Create the knowledge base
Same object as before.

### Step 2: Embed the knowledge base
Each `key: value` is sent to `text-embedding-3-small` (`dimensions: 384`) and the result is kept in `knowledgeBaseEmbeddings`.

### Step 3: Embed the query and find the most similar fact
Loop over every stored vector, compute cosine similarity, and keep the best one.

### Step 4: Send it to the LLM
Pass the retrieved fact as context together with the user query.

## What it fixes ✅
| Query | Stage 01 (keywords) | Stage 02 (embeddings) |
|-------|---------------------|------------------------|
| "can you tell how many years old I am" | ❌ no match | ✅ → `age: 21` |
| "mera naam kya hai?" | ❌ no match | ✅ → `name: Saurav Kumar` (works across languages) |
| "How much do I earn?" | ❌ no match | ✅ → `salary: 50000` |

Synonyms, paraphrases and even other languages now work, because we compare **meaning**.

## Problems ❌

### 1. Embeddings live only in memory and are rebuilt on every run
`createKnowledgeBaseEmbeddings()` runs **each time the program starts**. With 4 facts that's fine. With 100,000 document chunks it means:
- 100,000 embedding API calls on **every start** (slow and expensive 💸)
- Everything is lost when the process exits

There's no **persistent storage**.

### 2. Brute-force search: O(n)
```ts
for (const [key, embedding] of Object.entries(knowledgeBaseEmbeddings)) { cosineSimilarity(...) }
```
Each query compares against **every** vector. Fine for 4 items, too slow for millions. Real systems need an **index** (like HNSW) that finds the nearest vectors without checking all of them.

### 3. Only top-1, and no "not relevant" cutoff
- It returns just the single best match. A question like "what's my name and salary?" needs **two** facts, but only one is returned.
- It *always* returns something, even for "what's the weather today?", because some fact is always "the most similar". There's no similarity threshold.

### 4. The data is still hand-made key/value pairs
Real knowledge is long text (policies, PDFs). We need to **split documents into chunks**, embed each chunk, and store the original text next to its vector.

### 5. One API call per item
Each fact is embedded in a separate request. The embeddings API accepts an array as `input`, so you can embed many texts in one call.

## How the next strategy fixes it ➡️

**[03 – Vector Database (Qdrant)](./03_vector_db.md)**

| Problem here | How a vector DB fixes it |
|--------------|--------------------------|
| Vectors lost on exit, re-embedded every run | **Persistent storage**: embed once, store, query forever |
| O(n) brute-force loop | **ANN index (HNSW)**: fast search over millions of vectors |
| Only top-1 | `limit: topK` returns the k best matches with **scores** |
| Text and vector stored separately | **Payload**: the original text is stored *with* its vector |
| Hand-made key/value data | Load real text (`knowledge.txt`), split it into chunks, and store every chunk |
