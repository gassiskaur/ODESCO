"""
Project schemas. A project is the top-level workspace: it owns a research
question, an optional deadline, a status, and any number of chat threads
(research_sessions carry a project_id pointing back here).

Deadlines are calendar DATES (YYYY-MM-DD), not datetimes. A deadline of
"2026-11-15" means the same day for everyone; storing a datetime would make
"is it overdue?" depend on the server's / user's timezone.
"""
from __future__ import annotations

from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

ProjectStatus = Literal["active", "completed", "archived"]


def _clean_title(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    value = value.strip()
    if not value:
        raise ValueError("Title cannot be blank")
    return value


class ProjectCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    research_question: str = Field(default="", max_length=1000)
    deadline: Optional[date] = None

    _strip_title = field_validator("title")(_clean_title)


class ProjectUpdate(BaseModel):
    """PATCH body. Only fields the client actually sends are applied; sending
    "deadline": null explicitly clears the deadline (see model_fields_set)."""
    title: Optional[str] = Field(default=None, min_length=1, max_length=120)
    research_question: Optional[str] = Field(default=None, max_length=1000)
    deadline: Optional[date] = None
    status: Optional[ProjectStatus] = None

    _strip_title = field_validator("title")(_clean_title)
