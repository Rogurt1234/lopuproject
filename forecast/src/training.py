"""Monthly walk-forward fits with separate prior calibration and immutable artifacts."""

from __future__ import annotations

import gzip
import hashlib
import json
import os
from datetime import date, datetime, time, timedelta
from pathlib import Path

import numpy as np

from .evaluation import admission, horizon_metrics
from .features import (
    FEATURE_VERSION,
    PRICE_FEATURES,
    TALLINN,
    UTC,
    Samples,
    load_prices,
    make_samples,
)
from .model import (
    PARAMETERS,
    ROUNDS,
    bands,
    calibrate,
    fit_models,
    point_and_risk,
    save_models,
)


def _month_next(day: date) -> date:
    return (
        date(day.year + 1, 1, 1)
        if day.month == 12
        else date(day.year, day.month + 1, 1)
    )


def sample_cache(book, root: Path, feature_version: str | None = None) -> Samples:
    feature_version = feature_version or FEATURE_VERSION
    cache_id = hashlib.sha256((book.dataset_id + feature_version).encode()).hexdigest()
    path = root / "datasets" / (cache_id + ".npz")
    if path.exists():
        with np.load(path, allow_pickle=False) as data:
            return Samples(**{key: data[key] for key in Samples.__dataclass_fields__})
    samples = make_samples(
        book, weather_enabled=feature_version != "price-calendar-v1-original-only"
    )
    temporary = path.with_suffix(".tmp.npz")
    np.savez_compressed(
        temporary,
        **{key: getattr(samples, key) for key in Samples.__dataclass_fields__},
    )
    os.replace(temporary, path)
    return samples


def training_masks(samples: Samples, cutoff: datetime) -> tuple[np.ndarray, np.ndarray]:
    calibration_start = (cutoff - timedelta(days=35)).timestamp()
    fit = (
        (samples.available < calibration_start)
        & (samples.origins < calibration_start)
        & (samples.origins >= cutoff.timestamp() - 730 * 86400)
    )
    calibration = (
        (samples.available < cutoff.timestamp())
        & (samples.origins < cutoff.timestamp())
        & (samples.origins >= calibration_start)
    )
    return fit, calibration


def fit_at(samples: Samples, cutoff: datetime):
    fit, calibration = training_masks(samples, cutoff)
    if np.count_nonzero(fit) < 24 * 180 or np.count_nonzero(calibration) < 24 * 7:
        raise ValueError("Insufficient training/calibration history")
    models = fit_models(samples.x[fit], samples.y[fit])
    point, risk = point_and_risk(models, samples.x[calibration])
    model_cal = calibrate(
        samples.y[calibration], point, samples.horizons[calibration], risk
    )
    baseline_cal, choice = baseline_calibration(samples, calibration)
    return models, model_cal, baseline_cal, choice


def baseline_calibration(
    samples: Samples, calibration: np.ndarray, choice_override: dict | None = None
):
    choice = {}
    for h in range(1, 8):
        mask = calibration & (samples.horizons == h)
        b1 = (
            np.mean(np.abs(samples.y[mask] - samples.yesterday[mask]))
            if np.any(mask)
            else np.inf
        )
        b7 = (
            np.mean(np.abs(samples.y[mask] - samples.week[mask]))
            if np.any(mask)
            else np.inf
        )
        choice[str(h)] = (
            choice_override[str(h)]
            if choice_override
            else "yesterday"
            if b1 <= b7
            else "week"
        )
    selected = np.array(
        [
            samples.yesterday[i]
            if choice[str(int(samples.horizons[i]))] == "yesterday"
            else samples.week[i]
            for i in np.flatnonzero(calibration)
        ]
    )
    baseline_cal = calibrate(
        samples.y[calibration],
        selected,
        samples.horizons[calibration],
        np.zeros(len(selected), dtype=int),
    )
    return baseline_cal, choice


def walk_forward(
    samples: Samples, end: date, progress=None
) -> tuple[dict, list[dict], list[dict]]:
    start = end.replace(year=end.year - 1)
    target_start = datetime.combine(start, time(), TALLINN).timestamp()
    target_end = datetime.combine(end, time(), TALLINN).timestamp()
    fold = start - timedelta(days=7)
    collected: dict[str, list] = {
        key: []
        for key in (
            "origin",
            "target",
            "horizon",
            "y",
            "p10",
            "p50",
            "p90",
            "yesterday",
            "week",
            "baselineP50",
            "weatherAvailable",
        )
    }
    folds = []
    while fold < end:
        next_fold = min(_month_next(fold), end)
        cutoff = datetime.combine(fold, time(8), UTC)
        test = (
            (samples.origins >= cutoff.timestamp())
            & (samples.origins < datetime.combine(next_fold, time(8), UTC).timestamp())
            & (samples.targets >= target_start)
            & (samples.targets < target_end)
        )
        if np.any(test):
            models, calibration, _, choice = fit_at(samples, cutoff)
            point, risk = point_and_risk(models, samples.x[test])
            quantiles = bands(point, samples.horizons[test], risk, calibration)
            valid = np.all(np.isfinite(quantiles), axis=1)
            indices = np.flatnonzero(test)[valid]
            quantiles = quantiles[valid]
            for key, array in (
                ("origin", samples.origins),
                ("target", samples.targets),
                ("horizon", samples.horizons),
                ("y", samples.y),
                ("yesterday", samples.yesterday),
                ("week", samples.week),
            ):
                collected[key].extend(array[indices].tolist())
            for i, key in enumerate(("p10", "p50", "p90")):
                collected[key].extend(quantiles[:, i].tolist())
            collected["baselineP50"].extend(
                [
                    float(
                        samples.yesterday[i]
                        if choice[str(int(samples.horizons[i]))] == "yesterday"
                        else samples.week[i]
                    )
                    for i in indices
                ]
            )
            collected["weatherAvailable"].extend(
                np.all(
                    np.isfinite(samples.x[indices, PRICE_FEATURES:]), axis=1
                ).tolist()
                if samples.x.shape[1] > PRICE_FEATURES
                else [False] * len(indices)
            )
            folds.append(
                {
                    "originFrom": cutoff.isoformat(),
                    "originTo": datetime.combine(next_fold, time(8), UTC).isoformat(),
                    "trainingLabelsBefore": (cutoff - timedelta(days=35)).isoformat(),
                    "calibrationLabelsBefore": cutoff.isoformat(),
                    "samples": len(indices),
                }
            )
            if progress:
                progress({"fold": fold.isoformat(), "samples": len(indices)})
        fold = next_fold
    arrays = {key: np.array(values) for key, values in collected.items()}
    metrics = horizon_metrics(arrays)
    recent_start = target_end - 30 * 86400
    recent = horizon_metrics(
        {key: value[arrays["target"] >= recent_start] for key, value in arrays.items()}
    )
    return (
        {
            "arrays": arrays,
            "folds": folds,
            "period": {
                "from": start.isoformat(),
                "to": (end - timedelta(days=1)).isoformat(),
            },
        },
        metrics,
        recent,
    )


def train(
    root: Path, dataset_id: str, as_of: datetime | None = None, progress=None
) -> dict:
    as_of = as_of or datetime.now(UTC)
    book = load_prices(root / "datasets" / (dataset_id + ".jsonl"))
    samples = sample_cache(book, root)
    if progress:
        progress(
            {
                "stage": "features",
                "samples": len(samples.y),
                "columns": samples.x.shape[1],
            }
        )
    evaluation, metrics, recent = walk_forward(
        samples, as_of.astimezone(TALLINN).date(), progress
    )
    allowed, reasons = admission(metrics, recent)
    models, calibration, baseline_cal, choice = fit_at(samples, as_of)
    version = "lgbm-" + as_of.strftime("%Y%m%dT%H%M%SZ") + "-" + dataset_id[:10]
    directory = root / "models" / version
    directory.mkdir(parents=True, exist_ok=False)
    save_models(models, directory)
    for metric in metrics:
        metric["deployedEngine"] = (
            "lightgbm" if metric["horizon"] in allowed else "baseline"
        )
    report = {
        "version": version,
        "modelVersion": version,
        "createdAt": as_of.isoformat(),
        "evaluatedAt": as_of.isoformat(),
        "trainedThrough": datetime.fromtimestamp(
            float(np.max(samples.available[samples.available < as_of.timestamp()])), UTC
        ).isoformat(),
        "period": evaluation["period"],
        "method": "walk-forward",
        "originHourUtc": 8,
        "weatherPolicy": "as-issued-only",
        "featureVersion": FEATURE_VERSION,
        "features": "price-calendar-as-issued-weather",
        "datasetId": dataset_id,
        "metrics": metrics,
        "recent30": recent,
        "allowedHorizons": allowed,
        "reasons": reasons,
        "baselineChoice": choice,
        "calibration": calibration,
        "baselineCalibration": baseline_cal,
        "folds": evaluation["folds"],
        "parameters": PARAMETERS,
        "rounds": ROUNDS,
        "weatherSupportedMetrics": horizon_metrics(
            {
                key: value[evaluation["arrays"]["weatherAvailable"].astype(bool)]
                for key, value in evaluation["arrays"].items()
            }
        ),
        "warnings": [
            "ORIGINAL_WEATHER_COVERAGE_STARTS_2026_04_03",
            "SE1_SE3_UNAVAILABLE_WITHOUT_ENTSOE_TOKEN",
            "FI_PRODUCTION_UNAVAILABLE_WITHOUT_FINGRID_KEY",
            "HISTORICAL_PRICES_ARE_FINAL_SNAPSHOTS",
            "QUANTILES_ARE_EMPIRICAL_NOT_GUARANTEES",
        ],
    }
    encoded = json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2)
    (directory / "report.json").write_text(encoded + "\n", encoding="utf-8")
    with gzip.open(directory / "backtest.json.gz", "wt", encoding="utf-8") as output:
        json.dump(
            {key: value.tolist() for key, value in evaluation["arrays"].items()},
            output,
            allow_nan=False,
        )
    artifact_hash = hashlib.sha256()
    for artifact in sorted(directory.iterdir()):
        artifact_hash.update(artifact.name.encode())
        artifact_hash.update(artifact.read_bytes())
    return {
        "version": version,
        "artifactHash": artifact_hash.hexdigest(),
        "report": report,
    }
