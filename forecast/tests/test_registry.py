import json
import os

import numpy as np

from src import registry
from src.registry import activate


def prepare(tmp_path):
    old = {
        "baselineVersion": "old",
        "horizons": {"1": "old"},
        "decisions": {},
        "warnings": [],
        "metrics": [],
    }
    (tmp_path / "active.json").write_text(json.dumps(old), encoding="utf-8")
    directory = tmp_path / "models/new"
    directory.mkdir(parents=True)
    metrics = [
        {
            "horizon": h,
            "beatsBothBaselines": True,
            "cheapest3hHitRate": 0.2,
            "yesterday": {"cheapest3hHitRate": 0.1},
            "lastWeek": {"cheapest3hHitRate": 0.1},
        }
        for h in range(1, 8)
    ]
    recent = [
        {
            "horizon": h,
            "samples": 700,
            "mae": 1.0,
            "rmse": 2.0,
            "yesterday": {"mae": 2.0, "rmse": 3.0},
            "lastWeek": {"mae": 2.0, "rmse": 3.0},
        }
        for h in range(1, 8)
    ]
    return old, directory, metrics, recent


def test_rejected_window_quality_keeps_the_entire_incumbent_bundle(tmp_path):
    old, directory, metrics, recent = prepare(tmp_path)
    metrics[0]["cheapest3hHitRate"] = 0.05
    (directory / "report.json").write_text(
        json.dumps({"metrics": metrics, "recent30": recent}), encoding="utf-8"
    )
    result = activate(tmp_path, "new")
    assert result["rejectedCandidate"] == "new"
    assert result["baselineVersion"] == "old"
    assert json.loads((tmp_path / "active.json").read_text()) == old


def test_worse_paired_recent_error_rolls_back_without_mutating_active_artifacts(
    tmp_path, monkeypatch
):
    old, directory, metrics, recent = prepare(tmp_path)
    (directory / "report.json").write_text(
        json.dumps({"metrics": metrics, "recent30": recent}), encoding="utf-8"
    )
    monkeypatch.setattr(
        registry,
        "paired_recent_comparison",
        lambda *args: {"comparable": True, "candidateRegressed": True},
    )
    result = activate(tmp_path, "new")
    assert result["rejectionReasons"] == {"1": "AUTO_ROLLBACK_RECENT_REGRESSION"}
    assert json.loads((tmp_path / "active.json").read_text()) == old


def test_recent_comparison_replays_only_origins_after_the_frozen_model_was_available(
    tmp_path, monkeypatch
):
    directory = tmp_path / "models/old"
    directory.mkdir(parents=True)
    artifact = directory / "backtest.json.gz"
    artifact.write_bytes(b"")
    os.utime(artifact, (1000, 1000))
    candidate = tmp_path / "models/new"
    candidate.mkdir()
    (candidate / "report.json").write_text(json.dumps({"datasetId": "data"}))
    n = 500
    rows = {
        "origin": list(range(1000, 1000 + n)),
        "target": list(range(10000, 10000 + n)),
        "horizon": [1] * n,
        "y": [0] * n,
        "p50": [1] * n,
        "yesterday": [3] * n,
        "week": [4] * n,
    }
    old = {key: [] for key in rows}
    monkeypatch.setattr(
        registry,
        "_read_backtest",
        lambda root, version: rows if version == "new" else old,
    )
    origins = []

    class Builder:
        def __init__(self, book):
            pass

        def build(self, origin, target, horizon):
            origins.append(origin.timestamp())
            return [0.0], 0, 0

    monkeypatch.setattr(registry, "FeatureBuilder", Builder)
    monkeypatch.setattr(registry, "cached_book", lambda path: object())
    monkeypatch.setattr(registry, "cached_artifact", lambda path: ({}, {}))
    monkeypatch.setattr(
        registry,
        "point_and_risk",
        lambda models, x: (np.full(len(x), 2.0), np.zeros(len(x))),
    )
    result = registry.paired_recent_comparison(tmp_path, "new", "old", 1)
    assert result["samples"] == result["replayedSamples"] == 499
    assert min(origins) > 1000
    assert result["candidate"]["mae"] == 1
    assert result["incumbent"]["mae"] == 2
    assert result["candidateRegressed"] is False
