"""
Ingestion pipeline: handles document parsing, chunking, embedding,
and storage into the vector database and relational database.
"""
import os
import uuid
from pathlib import Path
from typing import List, Dict, Any

import pytesseract
from PIL import Image
import pypdf
import docx
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings
from langchain_chroma import Chroma
from langchain.schema import Document as LCDocument
import chromadb

from app.core.config import settings


# ── Embedding Factory ─────────────────────────────────────────

def get_embeddings():
    if settings.USE_LOCAL_LLM:
        from langchain_community.embeddings import OllamaEmbeddings
        return OllamaEmbeddings(
            base_url=settings.OLLAMA_BASE_URL,
            model="nomic-embed-text",
        )
    return OpenAIEmbeddings(
        model=settings.EMBEDDING_MODEL,
        openai_api_key=settings.OPENAI_API_KEY,
    )


def get_vector_store() -> Chroma:
    client = chromadb.HttpClient(
        host=settings.CHROMA_HOST,
        port=settings.CHROMA_PORT,
    )
    return Chroma(
        client=client,
        collection_name=settings.CHROMA_COLLECTION,
        embedding_function=get_embeddings(),
    )


# ── Text Extractors ───────────────────────────────────────────

def extract_text_from_pdf(file_path: str) -> str:
    reader = pypdf.PdfReader(file_path)
    texts = []
    for page in reader.pages:
        text = page.extract_text() or ""
        texts.append(text)
    return "\n".join(texts)


def extract_text_from_docx(file_path: str) -> str:
    doc = docx.Document(file_path)
    return "\n".join([para.text for para in doc.paragraphs if para.text])


def extract_text_from_image(file_path: str) -> str:
    img = Image.open(file_path)
    return pytesseract.image_to_string(img)


def extract_text_from_txt(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


def extract_text_from_url(url: str) -> tuple[str, str]:
    """Returns (title, text)"""
    import requests
    from bs4 import BeautifulSoup

    resp = requests.get(url, timeout=15, headers={"User-Agent": "Mozilla/5.0"})
    soup = BeautifulSoup(resp.content, "html.parser")
    title = soup.title.string if soup.title else url

    # Remove scripts/styles
    for tag in soup(["script", "style", "nav", "footer", "header"]):
        tag.decompose()

    text = soup.get_text(separator="\n", strip=True)
    return title, text


def extract_text_from_youtube(url: str) -> tuple[str, str]:
    from youtube_transcript_api import YouTubeTranscriptApi
    import re

    video_id_match = re.search(r"(?:v=|youtu\.be/)([A-Za-z0-9_-]{11})", url)
    if not video_id_match:
        raise ValueError(f"Cannot extract video ID from URL: {url}")

    video_id = video_id_match.group(1)
    transcript = YouTubeTranscriptApi.get_transcript(video_id)
    text = " ".join([t["text"] for t in transcript])
    return f"YouTube: {video_id}", text


# ── Chunker ───────────────────────────────────────────────────

def chunk_text(text: str, doc_id: str, metadata: Dict[str, Any]) -> List[LCDocument]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.CHUNK_SIZE,
        chunk_overlap=settings.CHUNK_OVERLAP,
        length_function=len,
        separators=["\n\n", "\n", ".", " ", ""],
    )
    chunks = splitter.split_text(text)
    documents = []
    for i, chunk in enumerate(chunks):
        chunk_metadata = {
            **metadata,
            "chunk_index": i,
            "chunk_id": f"{doc_id}_chunk_{i}",
        }
        documents.append(LCDocument(page_content=chunk, metadata=chunk_metadata))
    return documents


# ── Main Ingest Function ──────────────────────────────────────

def ingest_document(
    file_path: str | None,
    doc_id: str,
    doc_type: str,
    title: str,
    source_url: str | None = None,
) -> Dict[str, Any]:
    """
    Full ingestion pipeline:
    1. Extract raw text
    2. Chunk into overlapping segments
    3. Embed and store in ChromaDB
    4. Return stats
    """
    # 1. Extract text
    if doc_type == "pdf" and file_path:
        text = extract_text_from_pdf(file_path)
    elif doc_type == "docx" and file_path:
        text = extract_text_from_docx(file_path)
    elif doc_type == "image" and file_path:
        text = extract_text_from_image(file_path)
    elif doc_type in ("txt", "markdown") and file_path:
        text = extract_text_from_txt(file_path)
    elif doc_type == "url" and source_url:
        title, text = extract_text_from_url(source_url)
    elif doc_type == "youtube" and source_url:
        title, text = extract_text_from_youtube(source_url)
    else:
        raise ValueError(f"Unsupported doc_type: {doc_type}")

    word_count = len(text.split())

    # 2. Chunk
    metadata = {
        "doc_id": doc_id,
        "title": title,
        "doc_type": doc_type,
        "source_url": source_url or "",
    }
    chunks = chunk_text(text, doc_id, metadata)

    # 3. Embed + Store
    vector_store = get_vector_store()
    vector_store.add_documents(chunks)

    return {
        "doc_id": doc_id,
        "title": title,
        "chunk_count": len(chunks),
        "word_count": word_count,
    }
