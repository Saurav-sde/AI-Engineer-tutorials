# 03 – RAG with a Vector Database (Qdrant)

**File:** `src/03_qdrant.ts`
**Data:** `knowledge.txt` (company policy sentences)

## The problems from stage 02
- Embeddings were kept in a JS variable, so they were **lost on exit and re-created on every run**
- Search was a **brute-force loop** over every vector
- Only **top-1** was returned
- The knowledge was hand-made key/value pairs, not real documents

## Idea: a vector database

A **vector database** is a database built to **store vectors and quickly find the ones closest to a query vector**.

Qdrant stores **points**:
```ts
{
  id: 1,
  vector: [0.12, -0.03, ...],          // 384-dim embedding
  payload: { text: "Employees receive 24 days of paid leave per year" }  // original data
}
```
Points live in a **collection**, which is like a table. You set its vector size and distance metric when you create it.

It uses an **HNSW index** (Approximate Nearest Neighbour search), so it does **not** compare against every vector. Search stays fast with millions of points.

## Flow

```
             ┌──────────────────── INGESTION (once) ────────────────────┐
knowledge.txt ─► split on "." ─► chunks ─► embed each ─► points ─► Qdrant.upsert()
             └──────────────────────────────────────────────────────────┘

             ┌──────────────────── QUERY (every question) ──────────────┐
"How many vacations do i get?" ─► embed ─► Qdrant.query(limit: 3)
                                              │
                               top-3 chunks + scores (payload.text)
                                              │
                                              ▼
        Prompt: "Answer using ONLY this context... else say I don't know"
                                              │
                                              ▼
                                         LLM ─► Answer
             └──────────────────────────────────────────────────────────┘
```

### Step 1: Create the Qdrant client
Read `QDRANT_URL` and `QDRANT_API_KEY` from `.env`.

### Step 2: Create a collection
```ts
vectors: { size: 384, distance: 'Cosine' }
```
`size` **must match** the embedding dimensions (`dimensions: 384`). If they don't match, upserts fail.

### Step 3: Load the knowledge and split it into chunks
`knowledge.txt` is split on `.` → one sentence = one chunk.

### Step 4: Embed each chunk and upsert the points
Each chunk becomes `{ id, vector, payload: { text } }`.

### Step 5: Search
Embed the question, then `qdrantClient.query(..., { limit: topK, with_payload: true })` returns the top-k most similar chunks, **with scores and the original text**.

### Step 6: Ask the LLM with a grounded prompt
```
Answer the questions using only the information provided below.
Context: ...
If the answer is not present in the context, say: "i don't know based on the provided information"
```
This tells the model to stick to the retrieved facts, which **reduces hallucination**.

## What it fixes ✅
| Stage 02 problem | Stage 03 |
|------------------|----------|
| In-memory, lost on exit | Stored in Qdrant (persistent) |
| O(n) loop | HNSW index, fast at scale |
| Top-1 only | Top-k (`limit: 3`) with similarity scores |
| Text kept separately from vectors | Text stored in the `payload` next to the vector |
| Hand-made key/value data | Real text file, chunked |
| LLM could make things up | Prompt says to answer *only* from the context, or say "I don't know" |

Example: *"How many vacations do i get?"* doesn't contain "paid leave", but semantic search still finds **"Employees receive 24 days of paid leave per year"**.

## Problems / limitations ❌ (what to learn next)

### 1. Re-ingests everything on every run
The script **deletes and recreates the collection** and re-embeds all documents each time. That's fine for learning, but in a real app you'd:
- Split the code into an **ingest script** (run when the data changes) and a **query script** (run per question)
- Use stable IDs (for example, a hash of the text) so upserts update chunks instead of duplicating them

### 2. Naive chunking (`split('.')`)
- Breaks on any `.`: decimals (`3.5`), abbreviations (`e.g.`, `Rs.`), URLs
- One sentence per chunk loses context. "It is reviewed yearly" no longer says *what* "it" is.
- Better: chunk by tokens or paragraphs with **overlap**, or chunk by meaning (semantic chunking)

### 3. No metadata filtering
The payload only has `text`. Adding `{ source, department, updated_at }` lets you filter, for example only HR docs or only the latest version.

### 4. Pure vector search misses exact terms
Embeddings are fuzzy. Queries with exact codes, names or IDs ("policy HR-204") can be matched poorly. **Hybrid search** (dense vectors + keyword/BM25 sparse vectors) fixes this. Stage 01's keyword idea comes back, this time as a *helper* to vectors.

### 5. Top-k isn't always the best k
The closest vectors aren't always the most useful chunks. A **reranker** (a cross-encoder model) re-scores the top 20 and keeps the best 3.

### 6. No score threshold
`limit: 3` always returns 3 chunks, even when they're irrelevant. Adding a `score_threshold` stops unrelated context from being sent to the LLM.

### 7. One embedding request per chunk
Embed in batches (`input: string[]`) to cut latency and API calls.

## Summary of the journey

```
01 Keywords      → fast & simple, but only exact words
      │  fix: compare meaning instead of words
      ▼
02 Embeddings    → understands meaning, but in-memory, O(n), top-1
      │  fix: store and index vectors in a database
      ▼
03 Vector DB     → persistent, fast, top-k, real documents
      │  next: chunking, filters, hybrid search, reranking
      ▼
Production RAG
```
