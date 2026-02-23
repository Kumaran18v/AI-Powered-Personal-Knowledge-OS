"""
Celery async tasks for document ingestion pipeline.
These run in the background worker and update DB status.
"""
import asyncio
from celery import shared_task
from sqlalchemy.orm import Session
from sqlalchemy import create_engine

from app.core.config import settings
from app.ingestion.pipeline import ingest_document
from app.models.models import Document, DocumentStatus, Flashcard, Tag, DocumentTag


# Sync engine for Celery (Celery doesn't support async SQLAlchemy)
sync_engine = create_engine(settings.DATABASE_URL.replace("+asyncpg", ""))


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def process_document(self, doc_id: str, file_path: str | None, doc_type: str, title: str, source_url: str | None = None):
    """
    Main ingestion task:
    1. Extracts text from document
    2. Chunks and embeds
    3. Stores in ChromaDB
    4. Updates DB status + stats
    5. Triggers summarization + flashcard generation
    """
    from sqlalchemy.orm import sessionmaker
    Session = sessionmaker(bind=sync_engine)
    db = Session()

    try:
        # Mark as processing
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if not doc:
            return

        doc.status = DocumentStatus.PROCESSING
        db.commit()

        # Run ingestion pipeline
        result = ingest_document(
            file_path=file_path,
            doc_id=doc_id,
            doc_type=doc_type,
            title=title,
            source_url=source_url,
        )

        # Update document stats
        doc.chunk_count = result["chunk_count"]
        doc.word_count = result["word_count"]
        doc.status = DocumentStatus.COMPLETED
        db.commit()

        # Trigger follow-up async tasks
        generate_summary_and_tags.delay(doc_id)
        generate_flashcards_task.delay(doc_id)

    except Exception as exc:
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if doc:
            doc.status = DocumentStatus.FAILED
            doc.error_message = str(exc)
            db.commit()
        raise self.retry(exc=exc)
    finally:
        db.close()


@shared_task
def generate_summary_and_tags(doc_id: str):
    """Auto-summarize doc and create auto-suggested tags."""
    from sqlalchemy.orm import sessionmaker
    from app.ingestion.pipeline import get_vector_store
    from app.ai.rag_engine import summarize_document

    Session = sessionmaker(bind=sync_engine)
    db = Session()

    try:
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if not doc:
            return

        # Retrieve stored chunks
        vector_store = get_vector_store()
        docs = vector_store.similarity_search(
            f"summary of {doc.title}",
            k=10,
            filter={"doc_id": doc_id},
        )
        combined_text = "\n".join([d.page_content for d in docs])

        result = asyncio.run(summarize_document(combined_text))

        doc.summary = result.get("summary", "")
        db.commit()

        # Auto-create tags
        for tag_name in result.get("suggested_tags", [])[:5]:
            tag_name = tag_name.strip().lower()
            existing_tag = db.query(Tag).filter(Tag.name == tag_name).first()
            if not existing_tag:
                existing_tag = Tag(name=tag_name)
                db.add(existing_tag)
                db.flush()

            existing_link = db.query(DocumentTag).filter_by(
                document_id=doc_id, tag_id=existing_tag.id
            ).first()
            if not existing_link:
                db.add(DocumentTag(document_id=doc_id, tag_id=existing_tag.id))

        db.commit()

    except Exception as e:
        print(f"[generate_summary_and_tags] Error for {doc_id}: {e}")
    finally:
        db.close()


@shared_task
def generate_flashcards_task(doc_id: str):
    """Auto-generate spaced repetition flashcards from document."""
    from sqlalchemy.orm import sessionmaker
    from app.ingestion.pipeline import get_vector_store
    from app.ai.rag_engine import generate_flashcards

    Session = sessionmaker(bind=sync_engine)
    db = Session()

    try:
        vector_store = get_vector_store()
        docs = vector_store.similarity_search(
            query="key concepts facts",
            k=8,
            filter={"doc_id": doc_id},
        )
        combined_text = "\n".join([d.page_content for d in docs])

        cards = asyncio.run(generate_flashcards(combined_text))

        for card in cards:
            db.add(Flashcard(
                document_id=doc_id,
                question=card.get("question", ""),
                answer=card.get("answer", ""),
            ))
        db.commit()

    except Exception as e:
        print(f"[generate_flashcards_task] Error for {doc_id}: {e}")
    finally:
        db.close()
