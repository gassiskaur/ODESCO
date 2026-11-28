from datetime import datetime, timezone
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import get_current_user
from db import collections_collection, messages_collection, projects_collection, sessions_collection
from models.schemas import MessageCreate, SessionCreate
from processing_agent.agent import AgentTimeout, LLMUnavailable, run_agent
from routes.project_routes import require_project
from routes.utils import to_object_id

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/sessions", tags=["research"])


def _serialize(doc: dict) -> dict:
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    return doc


@router.post("")
async def create_session(payload: SessionCreate, user: dict = Depends(get_current_user)):
    if payload.project_id:
        await require_project(payload.project_id, user)  # 404 unless it's the caller's own project
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": user["id"],
        "project_id": payload.project_id,
        "title": payload.title or "New research session",
        "created_at": now,
        "updated_at": now,
    }
    result = await sessions_collection().insert_one(doc)
    doc["_id"] = result.inserted_id
    return _serialize(doc)


@router.get("")
async def list_sessions(project_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    query: dict = {"user_id": user["id"]}
    if project_id:
        query["project_id"] = project_id
    cursor = sessions_collection().find(query).sort("updated_at", -1)
    return [_serialize(doc) async for doc in cursor]


@router.delete("/{session_id}")
async def delete_session(session_id: str, user: dict = Depends(get_current_user)):
    session = await sessions_collection().find_one({"_id": to_object_id(session_id, "Session"), "user_id": user["id"]})
    if not session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found")
    await sessions_collection().delete_one({"_id": session["_id"]})
    await messages_collection().delete_many({"session_id": session_id})
    await collections_collection().delete_many({"session_id": session_id})
    return {"status": "deleted"}


async def _require_session(session_id: str, user: dict) -> dict:
    session = await sessions_collection().find_one({"_id": to_object_id(session_id, "Session"), "user_id": user["id"]})
    if not session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found")
    return session


async def _project_context(session: dict, user: dict) -> Optional[str]:
    """Short plain-text summary of the thread's project, fed to the agent. None for
    the auto-created Unsorted bucket or legacy threads (nothing meaningful to say)."""
    project_id = session.get("project_id")
    if not project_id:
        return None
    project = await projects_collection().find_one({"_id": to_object_id(project_id, "Project"), "user_id": user["id"]})
    if not project or project.get("system") == "unsorted":
        return None
    lines = [f"Title: {project['title']}"]
    if project.get("research_question"):
        lines.append(f"Research question: {project['research_question']}")
    if project.get("deadline"):
        lines.append(f"Deadline: {project['deadline']}")
    return "\n".join(lines)


@router.get("/{session_id}/messages")
async def get_messages(session_id: str, limit: int = 50, user: dict = Depends(get_current_user)):
    await _require_session(session_id, user)
    cursor = (
        messages_collection()
        .find({"session_id": session_id})
        .sort("created_at", 1)
        .limit(limit)
    )
    return [_serialize(doc) async for doc in cursor]


@router.post("/{session_id}/messages")
async def post_message(session_id: str, payload: MessageCreate, user: dict = Depends(get_current_user)):
    session = await _require_session(session_id, user)
    project_context = await _project_context(session, user)

    user_doc = {
        "session_id": session_id,
        "role": "user",
        "message_type": "text",
        "content": payload.message,
        "operation": payload.operation,
        "data": None,
        "created_at": datetime.now(timezone.utc),
    }
    await messages_collection().insert_one(user_doc)

    try:
        agent_result = await run_agent(
            session_id, payload.message, forced_operation=payload.operation, project_context=project_context
        )
    except LLMUnavailable:
        logger.warning("LLM unavailable (overloaded) for session %s", session_id)
        agent_result = {
            "message_type": "text",
            "content": (
                "The AI model is overloaded right now: Google is reporting high demand, and the "
                "backup model didn't respond either. Your message was saved. Please try again in "
                "a minute or two."
            ),
            "data": {"collection_id": None, "papers": []},
        }
    except AgentTimeout:
        logger.warning("Agent timed out for session %s", session_id)
        agent_result = {
            "message_type": "text",
            "content": "That took longer than the time limit. Try a narrower question, or send it again.",
            "data": {"collection_id": None, "papers": []},
        }
    except Exception:
        logger.exception("Agent run failed for session %s", session_id)
        agent_result = {
            "message_type": "text",
            "content": (
                "Something went wrong on the research agent's end while handling that — "
                "check the backend terminal for the actual error (often a Gemini API key or "
                "quota issue). Your message was saved, so you can try again once it's fixed."
            ),
            "data": {"collection_id": None, "papers": []},
        }

    agent_doc = {
        "session_id": session_id,
        "role": "agent",
        "message_type": agent_result["message_type"],
        "content": agent_result["content"],
        "operation": payload.operation,
        "data": agent_result["data"],
        "created_at": datetime.now(timezone.utc),
    }
    result = await messages_collection().insert_one(agent_doc)
    agent_doc["_id"] = result.inserted_id

    await sessions_collection().update_one(
        {"_id": session["_id"]},
        {"$set": {"updated_at": datetime.now(timezone.utc)}},
    )

    return _serialize(agent_doc)


@router.get("/{session_id}/collections/{collection_id}")
async def get_collection(session_id: str, collection_id: str, user: dict = Depends(get_current_user)):
    await _require_session(session_id, user)
    doc = await collections_collection().find_one({"session_id": session_id, "collection_id": collection_id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Collection not found")
    return _serialize(doc)
