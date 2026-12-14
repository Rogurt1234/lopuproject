"""Compare only matching out-of-sample origins before replacing an incumbent."""

from __future__ import annotations

import gzip
import json
import os
from datetime import datetime
from pathlib import Path

import numpy as np

from .evaluation import admission, errors
from .features import UTC, FeatureBuilder
from .inference import cached_artifact, cached_book
from .model import point_and_risk


def _read_backtest(root: Path, version: str) -> dict:
    with gzip.open(
        root / "models" / version / "backtest.json.gz", "rt", encoding="utf-8"
    ) as source:
        return json.load(source)


def paired_recent_comparison(
    root: Path, candidate: str, incumbent: str, horizon: int
) -> dict:
    new, old = _read_backtest(root, candidate), _read_backtest(root, incumbent)
    cutoff = max(new["target"]) + 3600 - 30 * 86400
    previous = {
        (origin, target, int(h)): i
        for i, (origin, target, h) in enumerate(
            zip(old["origin"], old["target"], old["horizon"], strict=True)
        )
        if int(h) == horizon and target >= cutoff
    }
    pairs = [
        (i, previous[(origin, target, int(h))])
        for i, (origin, target, h) in enumerate(
            zip(new["origin"], new["target"], new["horizon"], strict=True)
        )
        if (origin, target, int(h)) in previous
    ]
    actual = [new["y"][i] for i, _ in pairs]
    predicted = [new["p50"][i] for i, _ in pairs]
    retained = [old["p50"][j] for _, j in pairs]
    yesterday = [new["yesterday"][i] for i, _ in pairs]
    week = [new["week"][i] for i, _ in pairs]
    directory = root / "models" / incumbent
    completed = (directory / "backtest.json.gz").stat().st_mtime
    replay = [
        i
        for i, (origin, target, h) in enumerate(
            zip(new["origin"], new["target"], new["horizon"], strict=True)
        )
        if int(h) == horizon
        and target >= cutoff
        and origin > completed
        and (origin, target, int(h)) not in previous
    ]
    if replay:
        new_report = json.loads(
            (root / "models" / candidate / "report.json").read_text(encoding="utf-8")
        )
        builder = FeatureBuilder(
            cached_book(root / "datasets" / (new_report["datasetId"] + ".jsonl"))
        )
        x = np.array(
            [
                builder.build(
                    datetime.fromtimestamp(new["origin"][i], UTC),
                    datetime.fromtimestamp(new["target"][i], UTC),
                    horizon,
                )[0]
                for i in replay
            ],
            dtype=np.float32,
        )
        models, _ = cached_artifact(directory)
        frozen, _ = point_and_risk(models, x)
        for i, value in zip(replay, frozen, strict=True):
            actual.append(new["y"][i])
            predicted.append(new["p50"][i])
            retained.append(float(value))
            yesterday.append(new["yesterday"][i])
            week.append(new["week"][i])
    if len(actual) < 20 * 24:
        return {"comparable": False, "reason": "INSUFFICIENT_PAIRED_RECENT_ORIGINS"}
    actual = np.array(actual)
    candidate_error = errors(actual, np.array(predicted))
    old_error = errors(actual, np.array(retained))
    b1 = errors(actual, np.array(yesterday))
    b7 = errors(actual, np.array(week))
    return {
        "comparable": True,
        "samples": len(actual),
        "replayedSamples": len(replay),
        "candidate": candidate_error,
        "incumbent": old_error,
        "candidateRegressed": any(
            candidate_error[key] > old_error[key] + 1e-10 for key in ("mae", "rmse")
        ),
        "incumbentBeatsBaselines": all(
            old_error[key] < min(b1[key], b7[key]) for key in ("mae", "rmse")
        ),
    }


def activate(root: Path, version: str) -> dict:
    report = json.loads(
        (root / "models" / version / "report.json").read_text(encoding="utf-8")
    )
    old = (
        json.loads((root / "active.json").read_text(encoding="utf-8"))
        if (root / "active.json").exists()
        else {"horizons": {}}
    )
    selected, decisions = {}, {}
    allowed, reasons = admission(report["metrics"], report["recent30"])
    # Keep one coherent evaluated bundle if any currently qualified horizon regresses.
    # This avoids mixing accuracy periods from different retained model versions.
    rollback = {}
    for key, incumbent in old["horizons"].items():
        if incumbent == version:
            continue
        if int(key) not in allowed:
            rollback[key] = reasons.get(key, "NOT_QUALIFIED")
            continue
        comparison = paired_recent_comparison(root, version, incumbent, int(key))
        if not comparison["comparable"]:
            rollback[key] = comparison["reason"]
        elif comparison["candidateRegressed"]:
            rollback[key] = "AUTO_ROLLBACK_RECENT_REGRESSION"
    if rollback:
        return {**old, "rejectedCandidate": version, "rejectionReasons": rollback}
    for h in range(1, 8):
        key = str(h)
        if h not in allowed:
            decisions[key] = reasons.get(key, "NOT_QUALIFIED")
            # A fresh failed benchmark falls back to the validated baseline.
            continue
        selected[key] = version
        decisions[key] = "QUALIFIED"
    from .deployment_report import deployed_metrics

    choices = {
        str(row["horizon"]): "yesterday"
        if (row["yesterday"]["mae"], row["yesterday"]["rmse"])
        < (row["lastWeek"]["mae"], row["lastWeek"]["rmse"])
        else "week"
        for row in report["metrics"]
    }
    metrics, baseline_calibration = deployed_metrics(root, version, selected, choices)
    warnings = list(report["warnings"])
    if any(
        row["coverageP10P90"] is not None and row["coverageP10P90"] < 0.75
        for row in metrics
    ):
        warnings.append("P10_P90_UNDERCOVERAGE")
    result = {
        "baselineVersion": version,
        "horizons": selected,
        "decisions": decisions,
        "warnings": list(dict.fromkeys(warnings)),
        "metrics": metrics,
        "baselineChoice": choices,
        "baselineCalibration": baseline_calibration,
    }
    temporary = root / "active.tmp.json"
    temporary.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, root / "active.json")
    return result
