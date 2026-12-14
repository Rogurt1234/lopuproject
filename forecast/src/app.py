"""Private FastAPI boundary. No provider credentials or training data in responses."""

from __future__ import annotations

import asyncio
import hmac
import json
import logging
import os
import re
import secrets
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from .inference import predict
from .limits import BodyLimit
from .optimizer import PlanInput, optimize
from .registry import activate
from .training import train

ROOT = Path(
    os.environ.get(
        "FORECAST_DATA_DIR", str(Path(__file__).resolve().parents[1] / "var")
    )
).resolve()
TOKEN = os.environ.get("FORECAST_SERVICE_TOKEN", "")
app = FastAPI(
    title="Hommik internal electricity forecast",
    version="9.0.0",
    docs_url=None,
    redoc_url=None,
)
app.add_middleware(BodyLimit)
jobs: dict[str, dict] = {}
training_lock = asyncio.Lock()
inference_limit = asyncio.Semaphore(2)


async def authorize(authorization: str = Header(default="")):
    if len(TOKEN) < 32 or not hmac.compare_digest(authorization, "Bearer " + TOKEN):
        raise HTTPException(401, "Internal service authentication required")


class DatasetInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    datasetId: str = Field(pattern=r"^[a-f0-9]{64}$")


class VersionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: str = Field(pattern=r"^lgbm-[0-9]{8}T[0-9]{6}Z-[a-f0-9]{10}$")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/ready")
async def ready():
    return {
        "ready": len(TOKEN) >= 32,
        "modelLoaded": (ROOT / "active.json").exists(),
        "training": training_lock.locked(),
    }


async def run_training(job_id: str, dataset_id: str):
    async with training_lock:
        jobs[job_id]["status"] = "running"
        try:
            result = await asyncio.to_thread(train, ROOT, dataset_id)
            jobs[job_id] = {"status": "succeeded", **result}
        except Exception:
            logging.getLogger(__name__).exception("Forecast training failed")
            jobs[job_id] = {"status": "failed", "error": "TRAINING_FAILED"}


@app.post("/train", dependencies=[Depends(authorize)], status_code=202)
async def train_model(body: DatasetInput):
    if training_lock.locked() or any(
        job["status"] == "queued" for job in jobs.values()
    ):
        raise HTTPException(409, "Training already in progress")
    if not (ROOT / "datasets" / (body.datasetId + ".jsonl")).is_file():
        raise HTTPException(404, "Dataset not found")
    if len(jobs) >= 20:
        jobs.pop(next(iter(jobs)))
    job_id = secrets.token_hex(16)
    jobs[job_id] = {"status": "queued"}
    asyncio.create_task(run_training(job_id, body.datasetId))
    return {"jobId": job_id, "status": "queued"}


@app.get("/training/{job_id}", dependencies=[Depends(authorize)])
async def training_status(job_id: str):
    if not re.fullmatch(r"[a-f0-9]{32}", job_id) or job_id not in jobs:
        raise HTTPException(404, "Training job not found")
    return jobs[job_id]


@app.post("/models/activate", dependencies=[Depends(authorize)])
async def activate_model(body: VersionInput):
    if not (ROOT / "models" / body.version / "report.json").is_file():
        raise HTTPException(404, "Model not found")
    return await asyncio.to_thread(activate, ROOT, body.version)


@app.post("/predict", dependencies=[Depends(authorize)])
async def prediction(body: DatasetInput):
    if not (ROOT / "active.json").exists():
        raise HTTPException(
            503, "No evaluated model or calibrated baseline is available"
        )
    if not (ROOT / "datasets" / (body.datasetId + ".jsonl")).is_file():
        raise HTTPException(404, "Dataset not found")
    async with inference_limit:
        return await asyncio.to_thread(predict, ROOT, body.datasetId)


@app.get("/accuracy", dependencies=[Depends(authorize)])
async def accuracy():
    if not (ROOT / "active.json").exists():
        raise HTTPException(503, "No completed evaluation")
    active = json.loads((ROOT / "active.json").read_text(encoding="utf-8"))
    report = json.loads(
        (ROOT / "models" / active["baselineVersion"] / "report.json").read_text(
            encoding="utf-8"
        )
    )
    report["candidateMetrics"] = report["metrics"]
    report["metrics"] = active["metrics"]
    report["warnings"] = active["warnings"]
    return {"active": active, "report": report}


@app.post("/plan", dependencies=[Depends(authorize)])
async def deadline_plan(body: PlanInput):
    async with inference_limit:
        return await asyncio.to_thread(optimize, body)
