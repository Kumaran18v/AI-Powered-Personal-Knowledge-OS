"""Flashcard CRUD + SM-2 review endpoint."""
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.models.models import Flashcard

router = APIRouter()


class ReviewRequest(BaseModel):
    quality: int  # 0-5 (SM-2 quality rating)


class FlashcardCreate(BaseModel):
    document_id: str
    question: str
    answer: str


@router.get("/")
async def list_flashcards(
    due_only: bool = False,
    document_id: Optional[str] = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
):
    """List flashcards, optionally filtered to only those due for review."""
    query = select(Flashcard).order_by(Flashcard.next_review.asc()).limit(limit)
    if document_id:
        query = query.where(Flashcard.document_id == document_id)
    if due_only:
        now = datetime.now(timezone.utc)
        query = query.where(Flashcard.next_review <= now)

    result = await db.execute(query)
    cards = result.scalars().all()
    return [
        {
            "id": c.id,
            "document_id": c.document_id,
            "question": c.question,
            "answer": c.answer,
            "ease_factor": c.ease_factor,
            "interval_days": c.interval_days,
            "repetitions": c.repetitions,
            "next_review": c.next_review.isoformat() if c.next_review else None,
        }
        for c in cards
    ]


@router.post("/")
async def create_flashcard(body: FlashcardCreate, db: AsyncSession = Depends(get_db)):
    """Manually create a flashcard."""
    card = Flashcard(
        document_id=body.document_id,
        question=body.question,
        answer=body.answer,
    )
    db.add(card)
    await db.commit()
    await db.refresh(card)
    return {"id": card.id, "question": card.question}


@router.patch("/{card_id}/review")
async def review_flashcard(
    card_id: str,
    body: ReviewRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Apply SM-2 algorithm after a review session.
    quality: 0 = total blank, 3 = hard but recalled, 5 = perfect
    """
    if not 0 <= body.quality <= 5:
        raise HTTPException(status_code=400, detail="quality must be between 0 and 5")

    result = await db.execute(select(Flashcard).where(Flashcard.id == card_id))
    card = result.scalar_one_or_none()
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found")

    q = body.quality
    # SM-2 algorithm
    new_ef = max(1.3, card.ease_factor + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    if q < 3:
        new_repetitions = 0
        new_interval = 1
    elif card.repetitions == 0:
        new_repetitions = 1
        new_interval = 1
    elif card.repetitions == 1:
        new_repetitions = 2
        new_interval = 6
    else:
        new_repetitions = card.repetitions + 1
        new_interval = round(card.interval_days * new_ef)

    card.ease_factor = new_ef
    card.interval_days = new_interval
    card.repetitions = new_repetitions
    card.next_review = datetime.now(timezone.utc) + timedelta(days=new_interval)

    await db.commit()
    return {
        "id": card.id,
        "ease_factor": round(new_ef, 3),
        "interval_days": new_interval,
        "next_review": card.next_review.isoformat(),
    }


@router.delete("/{card_id}")
async def delete_flashcard(card_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Flashcard).where(Flashcard.id == card_id))
    card = result.scalar_one_or_none()
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found")
    await db.delete(card)
    await db.commit()
    return {"message": "Flashcard deleted"}
