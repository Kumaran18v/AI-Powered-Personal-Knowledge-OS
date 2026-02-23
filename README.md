# 🧠 AI-Powered Personal Knowledge OS

A self-hosted, privacy-first personal knowledge management platform that lets you ingest any document, ask questions in natural language, visualize knowledge graphs, and surface connections you never knew existed — powered by RAG (Retrieval-Augmented Generation).

> **What makes this different from Notion AI / Obsidian Copilot / Mem.ai?**
> - 🔒 **Fully local / self-hostable** — your data never leaves your machine unless you choose
> - 🔀 **Multi-modal ingestion** — PDFs, images (OCR), web pages, YouTube transcripts, audio (Whisper)
> - 🕸️ **Auto knowledge graph** — entities & relationships extracted and visualized automatically
> - 🎴 **Spaced repetition** — auto-generated flashcards from your notes with SM-2 scheduling
> - 🔍 **Hybrid search** — dense vector + BM25 keyword retrieval for maximum recall

---

## 🏗️ Architecture

```
frontend/          React + TypeScript + Vite (UI)
backend/           Python FastAPI (REST + WebSocket API)
  ├─ ingestion/    Document loaders, chunkers, embedding pipeline
  ├─ retrieval/    Hybrid retriever + cross-encoder reranker
  ├─ ai/           LLM chains, summarization, flashcard generation
  └─ graph/        NER + knowledge graph builder
docker-compose.yml Orchestrates all services
```

## 🚀 Quick Start

```bash
# Clone and enter project
cd "AI-Powered Personal Knowledge OS"

# Start all services
docker-compose up --build

# Frontend: http://localhost:5173
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs
```

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, TailwindCSS, shadcn/ui |
| Backend | Python 3.11, FastAPI, LangChain, SQLAlchemy |
| Vector DB | ChromaDB (local) / Qdrant (production) |
| Relational DB | PostgreSQL |
| Cache / Queue | Redis + Celery |
| AI | OpenAI GPT-4o / Ollama (local) |
| OCR | Tesseract / pytesseract |
| Containers | Docker + Docker Compose |

## 📄 License
MIT
