"""API routes for document management."""
import os
import uuid
import shutil
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.config import settings
from app.models.models import Document, DocumentType, DocumentStatus, DocumentTag, Tag
from app.tasks.ingestion_tasks import process_document

router = APIRouter()

ALLOWED_EXTENSIONS = {
    ".pdf": DocumentType.PDF,
    ".docx": DocumentType.DOCX,
    ".txt": DocumentType.TXT,
    ".md": DocumentType.MD,
    ".jpg": DocumentType.IMAGE,
    ".jpeg": DocumentType.IMAGE,
    ".png": DocumentType.IMAGE,
    ".webp": DocumentType.IMAGE,
}


@router.post("/upload", status_code=202)
async def upload_document(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
):
    """Upload and ingest a document file. Returns immediately; ingestion runs async."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    # Check file size
    file.file.seek(0, 2)
    size_mb = file.file.tell() / (1024 * 1024)
    file.file.seek(0)
    if size_mb > settings.MAX_UPLOAD_SIZE_MB:
        raise HTTPException(status_code=413, detail=f"File too large ({size_mb:.1f}MB). Max: {settings.MAX_UPLOAD_SIZE_MB}MB")

    doc_id = str(uuid.uuid4())
    doc_type = ALLOWED_EXTENSIONS[ext]
    doc_title = title or Path(file.filename or "").stem

    # Save file to disk
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    file_path = os.path.join(settings.UPLOAD_DIR, f"{doc_id}{ext}")
    with open(file_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    # Create DB record
    doc = Document(
        id=doc_id,
        title=doc_title,
        file_name=file.filename,
        file_path=file_path,
        doc_type=doc_type,
        status=DocumentStatus.PENDING,
    )
    db.add(doc)
    await db.commit()

    # Dispatch async ingestion task
    process_document.delay(doc_id, file_path, doc_type.value, doc_title)

    return {"id": doc_id, "title": doc_title, "status": "pending", "message": "Document queued for ingestion"}


@router.post("/url", status_code=202)
async def ingest_url(
    url: str,
    doc_type: str = "url",
    db: AsyncSession = Depends(get_db),
):
    """Ingest a web page or YouTube URL asynchronously."""
    if doc_type not in ("url", "youtube"):
        raise HTTPException(status_code=400, detail="doc_type must be 'url' or 'youtube'")
    if not url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="URL must start with http:// or https://")

    doc_id = str(uuid.uuid4())
    doc = Document(
        id=doc_id,
        title=url[:200],
        source_url=url,
        doc_type=DocumentType.URL if doc_type == "url" else DocumentType.YOUTUBE,
        status=DocumentStatus.PENDING,
    )
    db.add(doc)
    await db.commit()

    process_document.delay(doc_id, None, doc_type, url, url)

    return {"id": doc_id, "status": "pending", "message": "URL queued for ingestion"}


@router.get("/")
async def list_documents(
    status: Optional[str] = None,
    doc_type: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
):
    """List all ingested documents with optional filters."""
    query = select(Document).order_by(Document.created_at.desc()).limit(limit).offset(offset)
    if status:
        query = query.where(Document.status == status)
    if doc_type:
        query = query.where(Document.doc_type == doc_type)

    result = await db.execute(query)
    docs = result.scalars().all()
    return [
        {
            "id": d.id,
            "title": d.title,
            "doc_type": d.doc_type,
            "status": d.status,
            "chunk_count": d.chunk_count,
            "word_count": d.word_count,
            "summary": d.summary,
            "source_url": d.source_url,
            "created_at": d.created_at.isoformat() if d.created_at else None,
            "updated_at": d.updated_at.isoformat() if d.updated_at else None,
        }
        for d in docs
    ]


@router.get("/{doc_id}")
async def get_document(doc_id: str, db: AsyncSession = Depends(get_db)):
    """Get details of a specific document."""
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return {
        "id": doc.id,
        "title": doc.title,
        "doc_type": doc.doc_type,
        "status": doc.status,
        "chunk_count": doc.chunk_count,
        "word_count": doc.word_count,
        "summary": doc.summary,
        "source_url": doc.source_url,
        "error_message": doc.error_message,
        "created_at": doc.created_at.isoformat() if doc.created_at else None,
    }


@router.delete("/{doc_id}")
async def delete_document(doc_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a document and its vectors from ChromaDB."""
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Remove from vector store (best-effort)
    try:
        from app.ingestion.pipeline import get_vector_store
        vs = get_vector_store()
        vs.delete(where={"doc_id": doc_id})
    except Exception:
        pass  # ChromaDB might not be running; don't fail the delete

    # Remove uploaded file from disk
    if doc.file_path and os.path.exists(doc.file_path):
        os.remove(doc.file_path)

    await db.delete(doc)
    await db.commit()
    return {"message": "Document deleted successfully"}
