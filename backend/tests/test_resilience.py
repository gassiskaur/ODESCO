"""
Resilience of the Gemini call: per-call timeout, move-to-next-model, honest errors.
Fake SDK client only: no network, no API key. Run: python -m pytest tests -v --asyncio-mode=auto
"""
import sys
import time
import types
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from google.genai import errors
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import db as db_module
from config import settings
from processing_agent import agent
from processing_agent.agent import AgentTimeout, LLMUnavailable, _ResilientChat

OVERLOADED = lambda: errors.ServerError(503, {"error": {"message": "high demand", "status": "UNAVAILABLE"}})
RATE_LIMITED = lambda: errors.ClientError(429, {"error": {"message": "quota", "status": "RESOURCE_EXHAUSTED"}})
BAD_REQUEST = lambda: errors.ClientError(400, {"error": {"message": "bad", "status": "INVALID_ARGUMENT"}})
NOT_FOUND = lambda: errors.ClientError(404, {"error": {"message": "no such model", "status": "NOT_FOUND"}})


class FakeChat:
    def __init__(self, model, script, history):
        self.model, self.script, self.history, self.calls = model, script, history, 0  # script is SHARED per model

    def send_message(self, message):
        self.calls += 1
        outcome = self.script.pop(0)
        if isinstance(outcome, types.FunctionType):   # plain lambdas only; MagicMock replies are values
            outcome = outcome()
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    def get_history(self, curated=False):
        return [f"history-from-{self.model}"]


class FakeClient:
    """scripts: {model: [outcome, ...]}; an outcome is an exception, a value, or a callable producing either."""
    def __init__(self, scripts):
        self.scripts, self.created = scripts, []
        self.chats = MagicMock()
        self.chats.create.side_effect = self._create

    def _create(self, model, history, config):
        chat = FakeChat(model, self.scripts[model], history)
        self.created.append(chat)
        return chat


@pytest.fixture(autouse=True)
def fast(monkeypatch):
    sleep = AsyncMock()
    monkeypatch.setattr(agent.asyncio, "sleep", sleep)
    return sleep


def make(scripts, models=("primary", "backup")):
    client = FakeClient(scripts)
    return client, _ResilientChat(client, list(models), config=None, history=["h0"])


def far():
    return time.monotonic() + 30


# ---------- moving between models ----------

async def test_503_moves_straight_to_the_backup_without_retrying_the_overloaded_model():
    client, chat = make({"primary": [OVERLOADED()], "backup": ["OK"]})
    assert await chat.send("hi", far()) == "OK"
    assert client.created[0].calls == 1                      # primary tried exactly once
    assert chat.model == "backup"
    assert client.created[-1].history == ["history-from-primary"]   # conversation carried over


async def test_429_is_treated_as_transient():
    _, chat = make({"primary": [RATE_LIMITED()], "backup": ["OK"]})
    assert await chat.send("hi", far()) == "OK"


async def test_second_pass_after_the_whole_chain_failed_once(fast):
    _, chat = make({"primary": [OVERLOADED(), "RECOVERED"], "backup": [OVERLOADED(), OVERLOADED()]})
    assert await chat.send("hi", far()) == "RECOVERED"
    assert fast.await_count == 1                              # one short pause between passes, not between models


async def test_everything_down_raises_llm_unavailable():
    _, chat = make({"primary": [OVERLOADED()] * 2, "backup": [OVERLOADED()] * 2})
    with pytest.raises(LLMUnavailable):
        await chat.send("hi", far())


async def test_later_calls_stay_on_the_model_that_worked():
    client, chat = make({"primary": [OVERLOADED()], "backup": ["one", "two"]})
    await chat.send("a", far())
    assert await chat.send("b", far()) == "two"
    assert len(client.created) == 2                           # no flip-flopping back to the sick model


# ---------- fail fast on OUR errors ----------

async def test_bad_request_is_not_retried_or_masked():
    client, chat = make({"primary": [BAD_REQUEST()], "backup": ["never"]})
    with pytest.raises(errors.ClientError):
        await chat.send("hi", far())
    assert len(client.created) == 1 and client.created[0].calls == 1


async def test_bad_request_is_still_surfaced_when_already_on_the_backup():
    _, chat = make({"primary": [OVERLOADED()], "backup": ["fine", BAD_REQUEST()]})
    await chat.send("a", far())
    with pytest.raises(errors.ClientError):                   # a real bug must not be disguised as "overloaded"
        await chat.send("b", far())


async def test_unusable_fallback_name_is_skipped_not_fatal():
    _, chat = make({"primary": [OVERLOADED(), "OK"], "backup": [NOT_FOUND(), NOT_FOUND()]})
    assert await chat.send("hi", far()) == "OK"


async def test_nothing_usable_reports_unavailable_not_a_confusing_404():
    _, chat = make({"primary": [OVERLOADED()] * 2, "backup": [NOT_FOUND()] * 2})
    with pytest.raises(LLMUnavailable):
        await chat.send("hi", far())


async def test_single_model_no_fallback_ends_cleanly():
    _, chat = make({"primary": [OVERLOADED()] * 2}, models=("primary",))
    with pytest.raises(LLMUnavailable):
        await chat.send("hi", far())


# ---------- hangs and the time budget ----------

async def test_a_hung_model_is_abandoned_after_the_per_call_timeout(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_CALL_TIMEOUT_SECONDS", 0.05)
    hang = lambda: (time.sleep(0.4), "too late")[1]
    _, chat = make({"primary": [hang], "backup": ["OK"]})
    started = time.monotonic()
    assert await chat.send("hi", far()) == "OK"
    assert time.monotonic() - started < 0.35                  # did NOT wait for the hung call to finish


async def test_expired_budget_raises_timeout_without_calling_the_model():
    client, chat = make({"primary": ["never"], "backup": []})
    with pytest.raises(AgentTimeout):
        await chat.send("hi", time.monotonic() - 1)
    assert client.created[0].calls == 0


def test_http_timeout_is_a_generous_backstop_because_the_sdk_sends_it_to_google_as_a_deadline():
    # The SDK copies this into an X-Server-Timeout header (a deadline imposed on Google).
    # A tight value made Google answer 504 DEADLINE_EXCEEDED; it must stay well above our own caps.
    with patch.object(agent.genai, "Client") as ctor:
        agent._client = None
        agent._get_client()
        agent._client = None
    timeout_ms = ctor.call_args.kwargs["http_options"].timeout
    assert timeout_ms == int(agent._HTTP_BACKSTOP_SECONDS * 1000)
    assert timeout_ms > 4 * settings.GEMINI_CALL_TIMEOUT_SECONDS * 1000
    assert timeout_ms > settings.AGENT_TIMEOUT_SECONDS * 1000


async def test_the_last_model_is_not_cut_short_by_the_per_call_cap(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_CALL_TIMEOUT_SECONDS", 0.05)
    hang = lambda: (time.sleep(0.4), "too late")[1]
    slow_but_fine = lambda: (time.sleep(0.2), "OK")[1]       # 4x the cap, still inside the turn budget
    _, chat = make({"primary": [hang], "backup": [slow_but_fine]})
    assert await chat.send("hi", far()) == "OK"


async def test_a_single_configured_model_gets_the_whole_budget(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_CALL_TIMEOUT_SECONDS", 0.05)
    slow_but_fine = lambda: (time.sleep(0.2), "OK")[1]
    _, chat = make({"only": [slow_but_fine]}, models=("only",))
    assert await chat.send("hi", far()) == "OK"


def test_chain_never_collapses_to_one_model_when_gemini_model_is_flash(monkeypatch):
    # The real-world trap: .env pins GEMINI_MODEL=gemini-flash-latest and the default fallback
    # list also contains it. De-duplication left a single model, i.e. no fallback at all.
    monkeypatch.setattr(settings, "GEMINI_MODEL", "gemini-flash-latest")
    monkeypatch.setattr(settings, "GEMINI_FALLBACK_MODELS", ["gemini-flash-lite-latest", "gemini-flash-latest"])
    assert agent._model_chain() == ["gemini-flash-latest", "gemini-flash-lite-latest"]
    monkeypatch.setattr(settings, "GEMINI_MODEL", "gemini-flash-lite-latest")
    assert agent._model_chain() == ["gemini-flash-lite-latest", "gemini-flash-latest"]


def test_model_list_parsing_distinguishes_unset_from_empty():
    from config import _parse_models
    default = ["a", "b"]
    assert _parse_models(None, default) == ["a", "b"]          # variable not set -> default chain
    assert _parse_models("", default) == []                    # set but empty -> fallback disabled on purpose
    assert _parse_models(" x , y ,, ", default) == ["x", "y"]  # whitespace / trailing commas tolerated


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


def _models():
    chain = agent._model_chain()
    return chain[0], chain[1]


async def test_endpoint_answers_normally_when_the_primary_503s(api):
    h, sid = await _login_and_thread(api)
    primary, backup = _models()
    client = FakeClient({primary: [OVERLOADED()], backup: [reply("Answer from the backup model.")]})
    with patch("processing_agent.agent._get_client", return_value=client):
        r = await api.post(f"/api/sessions/{sid}/messages", json={"message": "hi", "operation": "auto"}, headers=h)
    assert r.status_code == 200 and r.json()["content"] == "Answer from the backup model."


async def test_endpoint_explains_overload_instead_of_a_generic_error(api):
    h, sid = await _login_and_thread(api)
    primary, backup = _models()
    client = FakeClient({primary: [OVERLOADED()] * 2, backup: [OVERLOADED()] * 2})
    with patch("processing_agent.agent._get_client", return_value=client):
        r = await api.post(f"/api/sessions/{sid}/messages", json={"message": "hi", "operation": "auto"}, headers=h)
    body = r.json()["content"]
    assert r.status_code == 200 and "overloaded" in body and "try again" in body.lower()
    assert "API key" not in body
