# RAG Learning Path: Overview

RAG (Retrieval-Augmented Generation) means: **find the relevant information first, then give it to the LLM along with the question.** The LLM doesn't know your private data (your salary, your company's leave policy), so you look it up and paste it into the prompt.

Each RAG system has the same three parts:

```
User Query ──► RETRIEVE relevant info ──► AUGMENT the prompt with it ──► GENERATE answer (LLM)
```

What changes from one version to the next is **how the retrieval works**. Each stage fixes a problem in the one before it.

| # | Stage | File | How retrieval works | Main problem it leaves |
|---|-------|------|--------------------|-------------------------|
| 1 | [Basic RAG](./01_basic_rag.md) | `src/01_basic_rag.ts` | Keyword matching (`query.includes(key)`) | Only matches exact words, so it misses the meaning |
| 2 | [RAG with Embeddings](./02_embedding.md) | `src/02_embedding.ts` | Vector similarity (cosine) | Vectors live in memory and get rebuilt on every run; search checks every item one by one, so it won't scale |
| 3 | [RAG with Vector DB](./03_vector_db.md) | `src/03_qdrant.ts` | Qdrant stores the vectors and finds the top-k matches | Naive chunking, no filtering or reranking (see "What's next") |

## The evolution in one picture

```
01 Basic RAG               02 Embeddings                    03 Vector DB (Qdrant)
──────────────             ──────────────                   ─────────────────────
"age" in query?            embed(query) · embed(fact)       embed(query) → Qdrant.query()
   │                          │                                │
   ▼                          ▼                                ▼
exact word match           meaning match                    meaning match
                           (in-memory, O(n) loop,           (stored and indexed,
                            rebuilt each run)                fast top-k, scales)

Problem: "how many         Problem: doesn't scale,          Next: better chunking,
years old am I?" fails     no storage, only top-1           metadata filters, hybrid
                                                            search, reranking
```

## Read in order

1. [01 – Basic RAG](./01_basic_rag.md)
2. [02 – RAG with Embeddings](./02_embedding.md)
3. [03 – RAG with a Vector Database](./03_vector_db.md)

## What's next (after the vector DB)

The vector DB solves *storage and search speed*. Retrieval *quality* is the next thing to work on:

- **Better chunking**: split by meaning or by token count with overlap, not just on `.`
- **Metadata filtering**: store `{department, date, source}` in the payload and filter on it (for example, only the HR policies)
- **Hybrid search**: combine keyword search (BM25 / sparse vectors) with dense vectors. Stage 01's keyword idea comes back, but as a helper alongside vectors
- **Reranking**: get the top 20 from the vector DB, then use a reranker model to pick the best 3
- **Query rewriting**: let the LLM rewrite a vague question before searching
- **Evaluation**: measure whether the retrieved chunks actually contain the answer
