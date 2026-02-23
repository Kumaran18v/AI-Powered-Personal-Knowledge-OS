import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager

from app.core.config import settings
from app.core.database import engine, Base
from app.api.v1 import documents, search, chat, graph, tags, health, flashcards

# ── Structured logging ────────────────────────────────────────
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("pkm")


# ── Lifespan ──────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up — creating database tables…")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    import os
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    logger.info("Startup complete.")
    yield
    logger.info("Shutting down.")


# ── Application ───────────────────────────────────────────────
app = FastAPI(
    title="AI-Powered Personal Knowledge OS",
    description="Self-hosted, privacy-first RAG knowledge management platform",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Global exception handler ──────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled error on {request.method} {request.url}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Check server logs."},
    )


# ── Routers ───────────────────────────────────────────────────
PREFIX = "/api/v1"
app.include_router(health.router,      prefix=PREFIX,                    tags=["Health"])
app.include_router(documents.router,   prefix=f"{PREFIX}/documents",     tags=["Documents"])
app.include_router(search.router,      prefix=f"{PREFIX}/search",        tags=["Search"])
app.include_router(chat.router,        prefix=f"{PREFIX}/chat",          tags=["Chat"])
app.include_router(graph.router,       prefix=f"{PREFIX}/graph",         tags=["Knowledge Graph"])
app.include_router(tags.router,        prefix=f"{PREFIX}/tags",          tags=["Tags"])
app.include_router(flashcards.router,  prefix=f"{PREFIX}/flashcards",    tags=["Flashcards"])
