"""Knowledge graph API route."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.models import Document, DocumentStatus
from app.graph.knowledge_graph import extract_knowledge_graph, merge_graphs
from app.ingestion.pipeline import get_vector_store

router = APIRouter()


@router.get("/")
async def get_knowledge_graph(db: AsyncSession = Depends(get_db)):
    """
    Build and return the merged knowledge graph for all completed documents.
    The graph is re-extracted from stored document chunks on each call.
    In production, this should be cached or pre-computed.
    """
    result = await db.execute(
        select(Document).filter(Document.status == DocumentStatus.COMPLETED)
    )
    docs = result.scalars().all()

    vector_store = get_vector_store()
    all_graph_data = []

    for doc in docs[:20]:  # Limit to 20 docs to avoid timeouts
        chunks = vector_store.similarity_search(
            "key concepts and entities",
            k=4,
            filter={"doc_id": doc.id},
        )
        combined_text = " ".join([c.page_content for c in chunks])
        try:
            graph_data = await extract_knowledge_graph(combined_text, doc.id)
            all_graph_data.append(graph_data)
        except Exception:
            continue

    merged = merge_graphs(all_graph_data)
    return merged
