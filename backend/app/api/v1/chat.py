"""WebSocket + REST chat API — fixed sync engine connection leak."""
import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db, SyncSessionLocal
from app.models.models import ChatSession, ChatMessage
from app.ai.rag_engine import stream_answer

router = APIRouter()


@router.post("/sessions")
async def create_session(db: AsyncSession = Depends(get_db)):
    session = ChatSession()
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return {"id": session.id, "title": session.title, "created_at": session.created_at.isoformat()}


@router.get("/sessions")
async def list_sessions(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ChatSession).order_by(ChatSession.created_at.desc()))
    sessions = result.scalars().all()
    return [{"id": s.id, "title": s.title, "created_at": s.created_at.isoformat()} for s in sessions]


@router.get("/sessions/{session_id}/messages")
async def get_messages(session_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.asc())
    )
    msgs = result.scalars().all()
    return [{"role": m.role, "content": m.content, "sources": m.source_doc_ids} for m in msgs]


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ChatSession).where(ChatSession.id == session_id))
    session = result.scalar_one_or_none()
    if session:
        await db.delete(session)
        await db.commit()
    return {"message": "Session deleted"}


@router.websocket("/ws/{session_id}")
async def chat_websocket(websocket: WebSocket, session_id: str):
    """
    Streaming chat WebSocket.
    Client sends: {"message": "user question"}
    Server streams: {"type": "token", "content": "..."} then {"type": "done"}
    """
    await websocket.accept()

    # Use module-level sync session (not a new engine per connection — fixes the leak)
    db_sync = SyncSessionLocal()

    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)
            user_message = payload.get("message", "").strip()
            if not user_message:
                continue

            # Persist user message
            user_msg = ChatMessage(session_id=session_id, role="user", content=user_message)
            db_sync.add(user_msg)
            db_sync.commit()

            # Load recent history for context window
            history_msgs = (
                db_sync.query(ChatMessage)
                .filter(ChatMessage.session_id == session_id)
                .order_by(ChatMessage.created_at.desc())
                .limit(12)
                .all()
            )
            chat_history = [{"role": m.role, "content": m.content} for m in reversed(history_msgs)]

            # Stream LLM response token by token
            full_response = ""
            async for token in stream_answer(user_message, chat_history):
                full_response += token
                await websocket.send_json({"type": "token", "content": token})

            await websocket.send_json({"type": "done"})

            # Persist assistant response
            assistant_msg = ChatMessage(
                session_id=session_id,
                role="assistant",
                content=full_response,
            )
            db_sync.add(assistant_msg)
            db_sync.commit()

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "content": str(e)})
        except Exception:
            pass
    finally:
        db_sync.close()
