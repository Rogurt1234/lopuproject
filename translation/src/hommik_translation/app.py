from __future__ import annotations

import asyncio
import logging
import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from starlette.exceptions import HTTPException
from starlette.types import ASGIApp, Receive, Scope, Send

from .engine import ArgosEngine, Engine, ModelUnavailable

log = logging.getLogger("hommik.translation")
Source = Literal["et", "en", "ru"]
Target = Literal["et", "ru"]
InputText = Annotated[str, StringConstraints(strict=True, min_length=1, max_length=2000)]
OutputText = Annotated[str, StringConstraints(strict=True, min_length=1, max_length=8000)]


@dataclass(frozen=True)
class Settings:
    token: str
    timeout_seconds: float = 7

    @classmethod
    def environment(cls) -> Settings:
        try:
            timeout = float(os.getenv("TRANSLATION_INFERENCE_TIMEOUT_SECONDS", "7"))
            if not 0.01 <= timeout <= 60:
                timeout = 7
        except ValueError:
            timeout = 7
        return cls(os.getenv("TRANSLATION_SERVICE_TOKEN", ""), timeout)


class Failure(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        self.status, self.code, self.message = status, code, message


def error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


class BodyLimit:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        chunks, size = [], 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            content = message.get("body", b"")
            size += len(content)
            if size > 256 * 1024:
                await error(413, "BODY_TOO_LARGE", "Request body exceeds 256 KiB.")(
                    scope, receive, send
                )
                return
            chunks.append(content)
            if not message.get("more_body", False):
                break
        payload = b"".join(chunks)
        first = True

        async def replay():
            nonlocal first
            if first:
                first = False
                return {"type": "http.request", "body": payload, "more_body": False}
            return await receive()

        await self.app(scope, replay, send)


class TranslationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    texts: list[InputText] = Field(min_length=1, max_length=40)
    source: Source
    target: Target

    @model_validator(mode="after")
    def total_length(self) -> TranslationRequest:
        if sum(map(len, self.texts)) > 40000:
            raise ValueError("Combined input exceeds 40000 characters.")
        return self


class TranslationResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    translations: list[OutputText]
    provider: Literal["argos"] = "argos"


class Pair(BaseModel):
    source: Source
    target: Target


class Health(BaseModel):
    available: bool
    reason: Literal["NOT_CONFIGURED", "MODEL_NOT_INSTALLED"] | None
    provider: Literal["argos"] = "argos"
    engineVersion: str | None
    pairs: list[Pair]


def create_app(engine: Engine | None = None, settings: Settings | None = None) -> FastAPI:
    engine = engine if engine is not None else ArgosEngine()
    settings = settings if settings is not None else Settings.environment()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="argos")
        app.state.slot = asyncio.Semaphore(1)
        yield
        app.state.executor.shutdown(wait=False, cancel_futures=True)

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(BodyLimit)

    async def authenticate(authorization: Annotated[str | None, Header()] = None) -> None:
        if len(settings.token) < 32:
            raise Failure(503, "NOT_CONFIGURED", "The private service token is not configured.")
        if not secrets.compare_digest(
            (authorization or "").encode(), ("Bearer " + settings.token).encode()
        ):
            raise Failure(401, "UNAUTHORIZED", "A valid private service token is required.")

    @app.exception_handler(Failure)
    async def failure_handler(_request, failure: Failure):
        return error(failure.status, failure.code, failure.message)

    @app.exception_handler(RequestValidationError)
    async def validation_handler(_request, _failure):
        return error(400, "VALIDATION_ERROR", "Invalid translation request.")

    @app.exception_handler(HTTPException)
    async def http_handler(_request, failure: HTTPException):
        return error(failure.status_code, "NOT_FOUND", "Endpoint not found.")

    @app.exception_handler(Exception)
    async def unexpected_handler(_request, _failure):
        log.error("Translation service unavailable", extra={"code": "TRANSLATION_FAILED"})
        return error(503, "TRANSLATION_FAILED", "The translation service is unavailable.")

    @app.get("/health", response_model=Health, dependencies=[Depends(authenticate)])
    async def health():
        version, pairs = await asyncio.to_thread(engine.snapshot)
        return Health(
            available=bool(pairs),
            reason=None if pairs else "MODEL_NOT_INSTALLED",
            engineVersion=version,
            pairs=[Pair(source=a, target=b) for a, b in pairs],
        )

    @app.post(
        "/translate", response_model=TranslationResponse, dependencies=[Depends(authenticate)]
    )
    async def translate(request: TranslationRequest):
        _version, pairs = await asyncio.to_thread(engine.snapshot)
        if (request.source, request.target) not in pairs:
            raise Failure(503, "MODEL_NOT_INSTALLED", "The requested local model is not installed.")
        try:
            await asyncio.wait_for(app.state.slot.acquire(), timeout=0.1)
        except TimeoutError:
            response = error(429, "TRANSLATION_BUSY", "The translation worker is busy.")
            response.headers["Retry-After"] = "1"
            return response
        task = asyncio.get_running_loop().run_in_executor(
            app.state.executor, engine.translate, request.texts, request.source, request.target
        )

        def completed(future):
            app.state.slot.release()
            if not future.cancelled():
                future.exception()

        task.add_done_callback(completed)
        try:
            values = await asyncio.wait_for(asyncio.shield(task), timeout=settings.timeout_seconds)
            if len(values) != len(request.texts):
                raise ValueError("Result count mismatch.")
            return TranslationResponse(translations=values)
        except TimeoutError:
            raise Failure(
                503, "TRANSLATION_TIMEOUT", "Translation exceeded its time limit."
            ) from None
        except ModelUnavailable:
            raise Failure(
                503, "MODEL_NOT_INSTALLED", "The requested local model is not installed."
            ) from None
        except (ValueError, TypeError, RuntimeError, OSError):
            log.warning("Local inference failed", extra={"code": "TRANSLATION_FAILED"})
            raise Failure(503, "TRANSLATION_FAILED", "Local inference failed.") from None

    return app


app = create_app()
