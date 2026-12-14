"""Read immutable text/JSON artifacts; never load pickles from callers."""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path

import numpy as np

from .features import TALLINN, UTC, FeatureBuilder, day_hours, load_prices
from .model import bands, load_models, point_and_risk


@lru_cache(maxsize=2)
def cached_book(path: Path):
    return load_prices(path)


@lru_cache(maxsize=8)
def cached_artifact(directory: Path):
    report = json.loads((directory / "report.json").read_text(encoding="utf-8"))
    return load_models(directory), report


def predict(root: Path, dataset_id: str, origin: datetime | None = None) -> dict:
    origin = origin or datetime.now(UTC)
    active = json.loads((root / "active.json").read_text(encoding="utf-8"))
    book = cached_book(root / "datasets" / (dataset_id + ".jsonl"))
    builder = FeatureBuilder(book)
    day = origin.astimezone(TALLINN).date()
    targets, features, horizons, b1, b7 = [], [], [], [], []
    for h in range(1, 8):
        for target in day_hours(day + timedelta(days=h)):
            x, yesterday, week = builder.build(origin, target, h)
            targets.append(target)
            features.append(x)
            horizons.append(h)
            b1.append(yesterday)
            b7.append(week)
    x = np.array(features, dtype=np.float32)
    hs = np.array(horizons)
    slots = []
    for h in range(1, 8):
        selected = np.flatnonzero(hs == h)
        version = active["horizons"].get(str(h))
        engine = "lightgbm" if version else "baseline"
        artifact_version = version or active["baselineVersion"]
        models, report = cached_artifact(root / "models" / artifact_version)
        if engine == "lightgbm":
            point, risk = point_and_risk(models, x[selected])
            quantiles = bands(point, hs[selected], risk, report["calibration"])
        else:
            point = np.array(
                [
                    b1[i] if active["baselineChoice"][str(h)] == "yesterday" else b7[i]
                    for i in selected
                ]
            )
            quantiles = bands(
                point,
                hs[selected],
                np.zeros(len(selected), dtype=int),
                active["baselineCalibration"],
            )
        metric = next(r for r in report["metrics"] if r["horizon"] == h)
        confidence = (
            "medium"
            if engine == "lightgbm"
            and h <= 3
            and metric["coverageP10P90"] is not None
            and 0.75 <= metric["coverageP10P90"] <= 0.9
            else "low"
        )
        if (
            engine == "lightgbm"
            and h == 1
            and metric["mae"] is not None
            and metric["mae"] < 10
            and metric["coverageP10P90"] is not None
            and 0.75 <= metric["coverageP10P90"] <= 0.88
        ):
            confidence = "high"
        for i, q in zip(selected, quantiles, strict=True):
            if not np.all(np.isfinite(q)):
                continue
            slots.append(
                {
                    "from": targets[i].isoformat(),
                    "to": (targets[i] + timedelta(hours=1)).isoformat(),
                    "p10": float(q[0]),
                    "p50": float(q[1]),
                    "p90": float(q[2]),
                    "confidence": confidence,
                    "modelVersion": artifact_version,
                    "engine": engine,
                }
            )
    return {
        "slots": sorted(slots, key=lambda row: row["from"]),
        "modelVersion": active["baselineVersion"],
        "generatedAt": origin.isoformat(),
        "warnings": active.get("warnings", []),
    }
