"""
The bounded LLM <-> tool loop (master prompt §10.1). This is the only place
that talks to Gemini. Route handlers call `run_agent()` and get back a
ready-to-persist message dict (message_type / content / data).
"""
from __future__ import annotations

import asyncio
import logging
import random
import time
import uuid

import httpx
from google import genai
from google.genai import errors, types

from config import settings
from db import collections_collection
from models.paper import Paper
from processing_agent.context_builder import (
    get_active_collection_summary,
    load_recent_messages,
    to_gemini_history,
)
from processing_agent.prompts import build_system_prompt
from processing_agent.tool_registry import TOOL_DECLARATIONS, execute_tool

_client: genai.Client | None = None


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        _client = genai.Client(api_key=settings.GEMINI_API_KEY)
    return _client


log = logging.getLogger(__name__)


class AgentTimeout(Exception):
    pass


class LLMUnavailable(Exception):
    """The model (and every fallback) kept failing with a transient error."""


ATTEMPTS_PER_MODEL = 2   # first try + one retry
BACKOFF_SECONDS = 1.5    # wait before the retry (jittered)


def _is_retryable(exc: Exception) -> bool:
    """Transient, provider-side failures: worth a retry / a different model.

    5xx (e.g. 503 "high demand") and 429 (rate limit / quota) qualify. Other 4xx
    (400 bad request, 401/403 bad key, 404 unknown model) are OUR bug: retrying
    can't help, so they must fail fast and loudly instead of being masked."""
    if isinstance(exc, errors.ServerError):
        return True
    if isinstance(exc, errors.ClientError):
        return exc.code == 429
    return isinstance(exc, httpx.TransportError)  # connection reset / DNS blip


def _model_chain() -> list[str]:
    chain = [settings.GEMINI_MODEL]
    for m in settings.GEMINI_FALLBACK_MODELS:
        if m not in chain:
            chain.append(m)
    return chain


class _ResilientChat:
    """A Gemini chat that survives overload: retry once, then move down the model
    chain, rebuilding the conversation on the next model from the SDK's history
    (the SDK only records a turn after a successful reply, so resending the pending
    message on the new chat can't duplicate it)."""

    def __init__(self, client, models: list[str], config, history):
        self._client, self._models, self._config = client, models, config
        self._index = 0
        self._chat = self._make(history)

    @property
    def model(self) -> str:
        return self._models[self._index]

    def _make(self, history):
        return self._client.chats.create(model=self.model, history=history, config=self._config)

    async def send(self, message, deadline: float):
        last_exc: Exception | None = None
        while True:
            for attempt in range(ATTEMPTS_PER_MODEL):
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise AgentTimeout("LLM call exceeded the time budget") from last_exc
                try:
                    return await asyncio.wait_for(
                        asyncio.to_thread(self._chat.send_message, message), timeout=remaining
                    )
                except asyncio.TimeoutError as exc:
                    raise AgentTimeout("LLM call exceeded the time budget") from exc
                except Exception as exc:  # noqa: BLE001 - classified below
                    if not _is_retryable(exc):
                        if self._index == 0:
                            raise  # e.g. bad key / bad request on the PRIMARY model: surface it
                        log.error("Fallback model %s failed with a non-retryable error: %s", self.model, exc)
                        raise LLMUnavailable("Primary model overloaded and fallback unusable") from last_exc
                    last_exc = exc
                    log.warning("Gemini %s failed (%s), attempt %d/%d", self.model, exc, attempt + 1, ATTEMPTS_PER_MODEL)
                    if attempt + 1 < ATTEMPTS_PER_MODEL:
                        wait = BACKOFF_SECONDS * random.uniform(0.75, 1.25)
                        await asyncio.sleep(max(0.0, min(wait, deadline - time.monotonic())))

            if self._index + 1 >= len(self._models):
                raise LLMUnavailable("All configured models are unavailable") from last_exc
            self._index += 1
            log.warning("Falling back to model %s", self.model)
            self._chat = self._make(self._chat.get_history(curated=True))


async def _persist_collection(session_id: str, name: str, papers: list[dict]) -> str:
    collection_id = f"col_{uuid.uuid4().hex[:10]}"
    doc = {
        "collection_id": collection_id,
        "session_id": session_id,
        "type": "paper_collection",
        "name": name,
        "paper_ids": [p["openalex_id"] for p in papers],
        "papers": papers,
    }
    await collections_collection().insert_one(doc)
    return collection_id


def _derive_message_type(last_tool_name: str | None, last_tool_result: dict | None) -> str:
    if last_tool_result and last_tool_result.get("status") == "needs_clarification":
        return "clarification"
    if last_tool_name == "search_works":
        return "search_results"
    if last_tool_name == "get_work_details":
        return "paper_details"
    if last_tool_name == "compare_papers":
        return "comparison"
    if last_tool_name == "analyze_papers":
        return "analysis"
    return "text"


async def run_agent(
    session_id: str,
    user_message: str,
    forced_operation: str = "auto",
    project_context: str | None = None,
) -> dict:
    start = time.monotonic()

    collection_id, collection_summary = await get_active_collection_summary(session_id)
    system_prompt = build_system_prompt(forced_operation, collection_summary, project_context)
    history_docs = await load_recent_messages(session_id)
    history = to_gemini_history(history_docs)

    client = _get_client()
    tools = [types.Tool(function_declarations=[
        types.FunctionDeclaration(**decl) for decl in TOOL_DECLARATIONS
    ])]
    chat = _ResilientChat(
        client,
        _model_chain(),
        types.GenerateContentConfig(system_instruction=system_prompt, tools=tools),
        history,
    )
    deadline = start + settings.AGENT_TIMEOUT_SECONDS

    last_tool_name: str | None = None
    last_tool_result: dict | None = None
    new_collection_id: str | None = None
    preview_papers: list[dict] = []

    message_to_send: str | types.Part = user_message
    for _ in range(settings.AGENT_MAX_ITERATIONS):
        if time.monotonic() - start > settings.AGENT_TIMEOUT_SECONDS:
            return {
                "message_type": "text",
                "content": "This is taking longer than expected — here's what I have so far. "
                           "Try narrowing your request and I can continue from there.",
                "data": {"collection_id": collection_id, "papers": preview_papers},
            }

        response = await chat.send(message_to_send, deadline)

        candidate = response.candidates[0]
        function_calls = [
            part.function_call for part in candidate.content.parts if part.function_call
        ]

        if not function_calls:
            final_text = response.text or ""
            message_type = _derive_message_type(last_tool_name, last_tool_result)
            extra = None
            if message_type == "clarification" and last_tool_result:
                extra = {"candidates": last_tool_result.get("candidates", [])}
            return {
                "message_type": message_type,
                "content": final_text,
                "data": {
                    "collection_id": new_collection_id or collection_id,
                    "papers": preview_papers,
                    "extra": extra,
                },
            }

        # Execute the (first) requested tool call and feed the result back.
        call = function_calls[0]
        tool_name = call.name
        tool_args = dict(call.args) if call.args else {}
        result = await execute_tool(tool_name, tool_args)

        last_tool_name, last_tool_result = tool_name, result

        if tool_name == "search_works" and result.get("status") == "ok" and result.get("papers"):
            papers = result["papers"]
            new_collection_id = await _persist_collection(
                session_id, name=f"Search: {tool_args.get('query') or tool_args.get('entity_name') or 'results'}",
                papers=papers,
            )
            preview_papers = [{"openalex_id": p["openalex_id"], "title": p["title"]} for p in papers]
        elif tool_name in ("analyze_papers", "compare_papers") and result.get("status") == "ok":
            preview_papers = [
                {"openalex_id": p["openalex_id"], "title": p["title"]} for p in result.get("papers", [])
            ]

        message_to_send = types.Part.from_function_response(name=tool_name, response=result)

    return {
        "message_type": "text",
        "content": "I wasn't able to fully complete this within the step limit — "
                   "could you narrow the request a bit?",
        "data": {"collection_id": new_collection_id or collection_id, "papers": preview_papers},
    }
