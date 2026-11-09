"""
Projects API. Every route is scoped to the authenticated user at the QUERY
level ({"_id": ..., "user_id": ...}); a project that belongs to someone else
is indistinguishable from one that doesn't exist (404), so ids can't be probed.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import get_current_user
from db import (
    collections_collection,
    messages_collection,
    projects_collection,
    sessions_collection,
)
from models.project import ProjectCreate, ProjectStatus, ProjectUpdate
from routes.utils import to_object_id

router = APIRouter(prefix="/api/projects", tags=["projects"])

UNSORTED_TITLE = "Unsorted"


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _public(doc: dict, session_count: int = 0, last_session_activity: Optional[datetime] = None) -> dict:
    updated = doc.get("updated_at")
    last_activity = max([d for d in (updated, last_session_activity) if d], default=None)
    return {
        "id": str(doc["_id"]),
        "title": doc["title"],
        "research_question": doc.get("research_question", ""),
        "deadline": doc.get("deadline"),  # "YYYY-MM-DD" or None
        "status": doc.get("status", "active"),
        "is_unsorted": doc.get("system") == "unsorted",
        "session_count": session_count,
        "last_activity": last_activity,
        "created_at": doc.get("created_at"),
        "updated_at": updated,
    }


async def _session_stats(user_id: str, project_ids: list[str]) -> dict[str, dict]:
    if not project_ids:
        return {}
    pipeline = [
        {"$match": {"user_id": user_id, "project_id": {"$in": project_ids}}},
        {"$group": {"_id": "$project_id", "n": {"$sum": 1}, "last": {"$max": "$updated_at"}}},
    ]
    return {row["_id"]: row async for row in sessions_collection().aggregate(pipeline)}


async def require_project(project_id: str, user: dict) -> dict:
    doc = await projects_collection().find_one(
        {"_id": to_object_id(project_id, "Project"), "user_id": user["id"]}
    )
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")
    return doc


async def ensure_unsorted_project(user_id: str) -> None:
    """
    Lazy, idempotent migration for sessions created before projects existed:
    if the user has sessions with no project_id, adopt them into a single
    "Unsorted" project. The upsert keeps concurrent calls (e.g. React dev
    strict-mode double effects) from creating two Unsorted projects.
    """
    orphans = await sessions_collection().count_documents({"user_id": user_id, "project_id": None})
    if orphans == 0:
        return
    now = _now()
    await projects_collection().update_one(
        {"user_id": user_id, "system": "unsorted"},
        {"$setOnInsert": {
            "user_id": user_id, "system": "unsorted", "title": UNSORTED_TITLE,
            "research_question": "", "deadline": None, "status": "active",
            "created_at": now, "updated_at": now,
        }},
        upsert=True,
    )
    unsorted = await projects_collection().find_one({"user_id": user_id, "system": "unsorted"})
    await sessions_collection().update_many(
        {"user_id": user_id, "project_id": None},
        {"$set": {"project_id": str(unsorted["_id"])}},
    )


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_project(payload: ProjectCreate, user: dict = Depends(get_current_user)):
    now = _now()
    doc = {
        "user_id": user["id"],
        "title": payload.title,
        "research_question": payload.research_question.strip(),
        "deadline": payload.deadline.isoformat() if payload.deadline else None,
        "status": "active",
        "system": None,
        "created_at": now,
        "updated_at": now,
    }
    result = await projects_collection().insert_one(doc)
    doc["_id"] = result.inserted_id
    return _public(doc)


@router.get("")
async def list_projects(
    include_archived: bool = False,
    status_filter: Optional[ProjectStatus] = None,
    user: dict = Depends(get_current_user),
):
    await ensure_unsorted_project(user["id"])

    query: dict = {"user_id": user["id"]}
    if status_filter:
        query["status"] = status_filter
    elif not include_archived:
        query["status"] = {"$ne": "archived"}

    docs = [d async for d in projects_collection().find(query).sort("updated_at", -1)]
    stats = await _session_stats(user["id"], [str(d["_id"]) for d in docs])
    return [
        _public(d, stats.get(str(d["_id"]), {}).get("n", 0), stats.get(str(d["_id"]), {}).get("last"))
        for d in docs
    ]


@router.get("/{project_id}")
async def get_project(project_id: str, user: dict = Depends(get_current_user)):
    doc = await require_project(project_id, user)
    stats = await _session_stats(user["id"], [project_id])
    s = stats.get(project_id, {})
    return _public(doc, s.get("n", 0), s.get("last"))


@router.patch("/{project_id}")
async def update_project(project_id: str, payload: ProjectUpdate, user: dict = Depends(get_current_user)):
    doc = await require_project(project_id, user)
    sent = payload.model_fields_set
    changes: dict = {}
    if "title" in sent and payload.title is not None:
        changes["title"] = payload.title
    if "research_question" in sent and payload.research_question is not None:
        changes["research_question"] = payload.research_question.strip()
    if "deadline" in sent:  # explicit null clears it
        changes["deadline"] = payload.deadline.isoformat() if payload.deadline else None
    if "status" in sent and payload.status is not None:
        changes["status"] = payload.status

    if changes:
        changes["updated_at"] = _now()
        await projects_collection().update_one({"_id": doc["_id"]}, {"$set": changes})
        doc = await projects_collection().find_one({"_id": doc["_id"]})

    stats = await _session_stats(user["id"], [project_id])
    s = stats.get(project_id, {})
    return _public(doc, s.get("n", 0), s.get("last"))


@router.delete("/{project_id}")
async def delete_project(project_id: str, user: dict = Depends(get_current_user)):
    """Cascade: threads, their messages and their paper collections go with the project."""
    doc = await require_project(project_id, user)
    session_docs = [s async for s in sessions_collection().find({"user_id": user["id"], "project_id": project_id})]
    session_ids = [str(s["_id"]) for s in session_docs]
    if session_ids:
        await messages_collection().delete_many({"session_id": {"$in": session_ids}})
        await collections_collection().delete_many({"session_id": {"$in": session_ids}})
        await sessions_collection().delete_many({"_id": {"$in": [s["_id"] for s in session_docs]}})
    await projects_collection().delete_one({"_id": doc["_id"]})
    return {"status": "deleted", "sessions_deleted": len(session_ids)}
