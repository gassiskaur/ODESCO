import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from auth.auth_routes import router as auth_router
from config import settings
from routes.project_routes import router as project_router
from routes.research_routes import router as research_router
from routes.voice_routes import router as voice_router

def configure_logging() -> None:
    """uvicorn configures only ITS OWN loggers; the root logger stays at WARNING, which silently
    drops every INFO line from our code (model timings, startup summary). Set it up explicitly,
    with timestamps, and quiet the chatty libraries."""
    level = os.getenv("LOG_LEVEL", "INFO").upper()
    logging.basicConfig(level=level, format="%(asctime)s %(levelname)-7s %(name)s: %(message)s", datefmt="%H:%M:%S")
    logging.getLogger().setLevel(level)  # basicConfig is a no-op if a handler already exists
    for noisy in ("httpx", "httpcore", "hpack", "google_genai", "faster_whisper", "pymongo", "passlib"):
        logging.getLogger(noisy).setLevel(logging.WARNING)


configure_logging()
log = logging.getLogger("odesco")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    from processing_agent.agent import _model_chain  # imported late: keeps startup order simple

    # Booleans only: never log a secret.
    log.info(
        "API ready | gemini models: %s | per-call cap %.0fs, turn budget %ss | keys set: gemini=%s openalex=%s | CORS: %s",
        " -> ".join(_model_chain()), settings.GEMINI_CALL_TIMEOUT_SECONDS, settings.AGENT_TIMEOUT_SECONDS,
        bool(settings.GEMINI_API_KEY), bool(settings.OPENALEX_API_KEY), settings.FRONTEND_ORIGIN,
    )
    if settings.JWT_SECRET == "dev-secret-change-me":
        log.warning("JWT_SECRET is the built-in default. Set a long random value in .env before deploying.")
    yield


app = FastAPI(title="Research Agent API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(project_router)
app.include_router(research_router)
app.include_router(voice_router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
