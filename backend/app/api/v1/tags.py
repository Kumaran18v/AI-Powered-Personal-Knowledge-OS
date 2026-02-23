"""Tags management API."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from app.core.database import get_db
from app.models.models import Tag

router = APIRouter()


class TagCreate(BaseModel):
    name: str
    color: str = "#6366f1"


@router.get("/")
async def list_tags(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Tag).order_by(Tag.name))
    tags = result.scalars().all()
    return [{"id": t.id, "name": t.name, "color": t.color} for t in tags]


@router.post("/")
async def create_tag(tag: TagCreate, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(Tag).filter(Tag.name == tag.name.lower()))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Tag already exists")
    new_tag = Tag(name=tag.name.lower(), color=tag.color)
    db.add(new_tag)
    await db.commit()
    await db.refresh(new_tag)
    return {"id": new_tag.id, "name": new_tag.name, "color": new_tag.color}


@router.delete("/{tag_id}")
async def delete_tag(tag_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Tag).filter(Tag.id == tag_id))
    tag = result.scalar_one_or_none()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")
    await db.delete(tag)
    await db.commit()
    return {"message": "Tag deleted"}
