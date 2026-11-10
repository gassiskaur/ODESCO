"""
Resilience of the Gemini call: retry, model fallback, honest errors.
Fake SDK client only: no network, no API key. Run: python -m pytest tests -v --asyncio-mode=auto
"""
import sys
import time
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from google.genai import errors
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import db as db_module
from processing_agent import agent
from processing_agent.agent import AgentTimeout, LLMUnavailable, _ResilientChat

OVERLOADED = lambda: errors.ServerError(503, {"error": {"message": "high demand", "status": "UNAVAILABLE"}})
RATE_LIMITED = lambda: errors.ClientError(429, {"error": {"message": "quota", "status": "RESOURCE_EXHAUSTED"}})
BAD_REQUEST = lambda: errors.ClientError(400, {"error": {"message": "bad", "status": "INVALID_ARGUMENT"}})
NOT_FOUND = lambda: errors.ClientError(404, {"error": {"message": "no such model", "status": "NOT_FOUND"}})


class FakeChat:
    def __init__(self, model, script, history):
        self.model, self.script, self.history, self.calls = model, list(script), history, 0

    def send_message(self, message):
        self.calls += 1
        outcome = self.script.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    def get_history(self, curated=False):
        return [f"history-from-{self.model}"]


class FakeClient:
    """scripts: {model_name: [outcome, ...]}; an outcome is an exception to raise or a value to return."""
    def __init__(self, scripts):
        self.scripts, self.created = scripts, []
        self.chats = MagicMock()
        self.chats.create.side_effect = self._create

    def _create(self, model, history, config):
        chat = FakeChat(model, self.scripts[model], history)
        self.created.append(chat)
        return chat


@pytest.fixture(autouse=True)
def no_real_sleep(monkeypatch):
    monkeypatch.setattr(agent.asyncio, "sleep", AsyncMock())


def make(scripts, models=("primary", "backup")):
    client = FakeClient(scripts)
    return client, _ResilientChat(client, list(models), config=None, history=["h0"])


def far_deadline():
    return time.monotonic() + 30


# ---------- retry ----------

async def test_one_transient_503_is_retried_on_the_same_model():
    client, chat = make({"primary": [OVERLOADED(), "OK"], "backup": []})
    assert await chat.send("hi", far_deadline()) == "OK"
    assert chat.model == "primary" and len(client.created) == 1 and client.created[0].calls == 2


async def test_rate_limit_429_is_treated_as_transient():
    client, chat = make({"primary": [RATE_LIMITED(), "OK"], "backup": []})
    assert await chat.send("hi", far_deadline()) == "OK"


# ---------- fallback ----------

async def test_falls_back_after_primary_keeps_failing_and_carries_history_over():
    client, chat = make({"primary": [OVERLOADED(), OVERLOADED()], "backup": ["FROM_BACKUP"]})
    assert await chat.send("hi", far_deadline()) == "FROM_BACKUP"
    assert chat.model == "backup"
    assert client.created[1].history == ["history-from-primary"]   # conversation rebuilt, not lost


async def test_later_calls_in_the_same_turn_stay_on_the_working_model():
    client, chat = make({"primary": [OVERLOADED(), OVERLOADED()], "backup": ["one", "two"]})
    await chat.send("a", far_deadline())
    assert await chat.send("b", far_deadline()) == "two"
    assert len(client.created) == 2   # no flip-flopping back to the overloaded model


async def test_everything_overloaded_raises_llm_unavailable():
    _, chat = make({"primary": [OVERLOADED()] * 2, "backup": [OVERLOADED()] * 2})
    with pytest.raises(LLMUnavailable):
        await chat.send("hi", far_deadline())


async def test_unusable_fallback_model_is_not_reported_as_a_confusing_404():
    _, chat = make({"primary": [OVERLOADED()] * 2, "backup": [NOT_FOUND()]})
    with pytest.raises(LLMUnavailable):
        await chat.send("hi", far_deadline())


# ---------- fail fast on OUR errors ----------

async def test_bad_request_on_primary_is_not_retried_or_masked():
    client, chat = make({"primary": [BAD_REQUEST(), "never"], "backup": []})
    with pytest.raises(errors.ClientError):
        await chat.send("hi", far_deadline())
    assert client.created[0].calls == 1 and len(client.created) == 1


async def test_no_fallback_configured_still_ends_cleanly():
    _, chat = make({"primary": [OVERLOADED()] * 2}, models=("primary",))
    with pytest.raises(LLMUnavailable):
        await chat.send("hi", far_deadline())


# ---------- time budget ----------

async def test_expired_deadline_raises_timeout_without_calling_the_model():
    client, chat = make({"primary": ["never"], "backup": []})
    with pytest.raises(AgentTimeout):
        await chat.send("hi", time.monotonic() - 1)
    assert client.created[0].calls == 0


# ---------- the real endpoint, end to end ----------

@pytest.fixture
def fake_mongo():
    c = AsyncMongoMockClient()
    with patch.object(db_module, "_client", c), patch.object(db_module, "get_client", return_value=c):
        yield c


@pytest.fixture
async def api(fake_mongo):
    import main
    async with AsyncClient(transport=ASGITransport(app=main.app), base_url="http://test") as c:
        yield c


async def _login_and_thread(api):
    r = await api.post("/api/auth/register", json={"email": "r@example.com", "password": "password123"})
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    sid = (await api.post("/api/sessions", json={}, headers=h)).json()["id"]
    return h, sid


def reply(text):
    part = MagicMock(function_call=None, text=text)
    resp = MagicMock(text=text)
    resp.candidates = [MagicMock(content=MagicMock(parts=[part]))]
    return resp


async def test_endpoint_answers_normally_when_primary_503s_and_backup_works(api):
    h, sid = await _login_and_thread(api)
    client = FakeClient({"gemini-flash-latest": [OVERLOADED(), OVERLOADED()],
                         "gemini-flash-lite-latest": [reply("Answer from the backup model.")]})
    with patch("processing_agent.agent._get_client", return_value=client):
        r = await api.post(f"/api/sessions/{sid}/messages", json={"message": "hi", "operation": "auto"}, headers=h)
    assert r.status_code == 200
    assert r.json()["content"] == "Answer from the backup model."


async def test_endpoint_explains_overload_instead_of_a_generic_error(api):
    h, sid = await _login_and_thread(api)
    client = FakeClient({"gemini-flash-latest": [OVERLOADED()] * 2, "gemini-flash-lite-latest": [OVERLOADED()] * 2})
    with patch("processing_agent.agent._get_client", return_value=client):
        r = await api.post(f"/api/sessions/{sid}/messages", json={"message": "hi", "operation": "auto"}, headers=h)
    assert r.status_code == 200
    body = r.json()["content"]
    assert "overloaded" in body and "try again" in body.lower()
    assert "API key" not in body                     # the old generic text blamed the key; that'd mislead here
