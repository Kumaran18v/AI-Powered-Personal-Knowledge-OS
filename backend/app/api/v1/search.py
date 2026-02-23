"""Search and Q&A API routes."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional

from app.ai.rag_engine import query_knowledge_base

router = APIRouter()


class SearchRequest(BaseModel):
    query: str
    top_k: int = 8
    filter_doc_type: Optional[str] = None


@router.post("/")
async def semantic_search(request: SearchRequest):
    """
    Hybrid semantic search + RAG answer generation.
    Returns grounded answer + source citations.
    """
    filter_metadata = None
    if request.filter_doc_type:
        filter_metadata = {"doc_type": request.filter_doc_type}

    result = await query_knowledge_base(
        question=request.query,
        filter_metadata=filter_metadata,
    )
    return result
