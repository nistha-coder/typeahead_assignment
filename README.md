# Search Typeahead System

A production-inspired autocomplete search engine built from first principles. The system evolved from a PostgreSQL-backed prefix lookup into a low-latency architecture featuring an in-memory Trie, consistent-hashing cache, recency-aware ranking, and asynchronous batch write aggregation.

## Project Overview

The goal of this project is to provide fast and scalable autocomplete suggestions while supporting dynamic popularity updates and trending queries.

### Features

* Character-level Trie for prefix search
* Cache-aside architecture with consistent hashing
* Trending-aware ranking using recent search activity
* Asynchronous batch write aggregation
* Cache invalidation for freshness
* Metrics and observability endpoints
* Interactive React frontend

---

# Architecture

```text
                     ┌────────────────────┐
                     │   React Frontend   │
                     │ (Vite + Debounce)  │
                     └─────────┬──────────┘
                               │
                               ▼
                     ┌────────────────────┐
                     │      FastAPI       │
                     └─────────┬──────────┘
                               │
             ┌─────────────────┴─────────────────┐
             │                                   │
        READ PATH                          WRITE PATH
             │                                   │
             ▼                                   ▼
   ┌──────────────────┐              ┌──────────────────┐
   │  Cache Cluster   │              │   Batch Writer   │
   │ Consistent Hash  │              │  In-Memory Buffer│
   └────────┬─────────┘              └────────┬─────────┘
            │                                 │
            ▼                                 ▼
   ┌──────────────────┐              ┌──────────────────┐
   │      Trie        │              │    PostgreSQL    │
   │ Prefix Search    │              │ Persistent Store │
   └──────────────────┘              └──────────────────┘
```

## Architecture Explanation

### Read Flow

1. User types a prefix.
2. FastAPI checks the cache.
3. Cache hit → suggestions returned immediately.
4. Cache miss → Trie performs prefix search.
5. Results are cached and returned.

### Write Flow

1. User submits a search.
2. Request is added to an in-memory buffer.
3. Background writer aggregates updates.
4. Batched UPSERTs are written to PostgreSQL.
5. Related cache entries are invalidated.

---

# Design Decisions & Tradeoffs

## Trie vs PostgreSQL Prefix Queries

### Chosen

Trie for autocomplete reads.

### Why

* O(prefix length) lookup
* Fast in-memory traversal
* Independent from database latency

### Tradeoff

* Higher memory usage
* Must rebuild after restart

---

## Consistent Hashing vs Modulo Hashing

### Chosen

MD5-based consistent hashing ring.

### Why

* Minimizes key movement during scaling
* Better cache stability

### Tradeoff

* More implementation complexity
* Ring management overhead

---

## Batch Writes vs Direct Writes

### Chosen

Asynchronous batch writer.

### Why

* Reduces database write load
* Aggregates duplicate searches

### Tradeoff

* Buffered events can be lost on crash
* Slight delay before persistence

---

## Active Invalidation vs TTL Only

### Chosen

Active prefix invalidation after flush.

### Why

* Trending updates become visible immediately
* Avoids stale rankings

### Tradeoff

* More cache churn
* Additional invalidation logic

---

# API Documentation

## GET /suggest

Returns autocomplete suggestions.

### Example

```http
GET /suggest?q=iph&mode=trending
```

### Response

```json
{
  "query": "iph",
  "suggestions": [
    {
      "query": "iphone 15 pro case",
      "count": 987
    }
  ]
}
```

---

## POST /search

Records a search event.

### Request

```json
{
  "query": "iphone 15 pro case"
}
```

### Response

```json
{
  "buffered": true
}
```

---

## GET /trending

Returns globally trending queries.

---

## GET /cache/debug

Shows cache ownership and TTL information.

---

## GET /cache/stats

Returns per-node cache statistics.

---

## GET /metrics

Returns latency, cache, and batch writer metrics.

---

## GET /health

Health check endpoint.

---

# Database Schema

```sql
CREATE TABLE queries (
    id BIGSERIAL PRIMARY KEY,
    query_text TEXT UNIQUE NOT NULL,

    historical_count BIGINT NOT NULL DEFAULT 0,
    recent_count BIGINT NOT NULL DEFAULT 0,

    last_searched_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

# Tech Stack

| Layer            | Technology               |
| ---------------- | ------------------------ |
| Frontend         | React 18, Vite           |
| Backend          | FastAPI, Uvicorn         |
| Database         | PostgreSQL 16            |
| Cache            | In-process Cache Cluster |
| Search Engine    | Character-level Trie     |
| Testing          | Pytest                   |
| Containerization | Docker                   |

---

# Running Locally

## Prerequisites

* Docker
* Python 3.12+
* Node.js 18+

## Start PostgreSQL

```bash
docker compose up -d
```

## Backend Setup

```bash
cd backend

python -m venv .venv

# Windows
.venv\Scripts\activate

pip install -r requirements.txt

python scripts/load_dataset.py

uvicorn app.main:app --reload
```

Backend:

```text
http://localhost:8000
```

Swagger Docs:

```text
http://localhost:8000/docs
```

## Frontend Setup

```bash
cd frontend

npm install
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

# Screenshots

## Home Page

![Home](docs/screenshots/home.png)

## Suggestions Panel

![Suggestions](docs/screenshots/suggestions.png)

## Metrics Dashboard

![Metrics](docs/screenshots/metrics.png)

---

# Demo Video

Add a demo recording showing:

1. Autocomplete suggestions
2. Cache hit vs cache miss
3. Trending mode
4. Search submission
5. Metrics dashboard
6. Batch write behavior

---

# Project Structure

```text
typeahead-phase5/
├── backend/
├── frontend/
├── db/
├── data/
├── docs/
├── docker-compose.yml
└── README.md
```

---

# Known Limitations

* Cache is process-local and not Redis-backed
* Batch buffer is not durable
* Single-process Trie
* No distributed coordination
* No Kafka or message queue

---

# License

This repository currently does not include a license file.
