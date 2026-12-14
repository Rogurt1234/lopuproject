"""Out-of-sample metrics and per-horizon admission decisions."""

from __future__ import annotations

from datetime import datetime

import numpy as np

from .features import TALLINN, UTC, day_hours


def errors(y: np.ndarray, prediction: np.ndarray) -> dict:
    valid = np.isfinite(y) & np.isfinite(prediction)
    if not np.any(valid):
        return {"mae": None, "rmse": None}
    residual = prediction[valid] - y[valid]
    return {
        "mae": float(np.mean(np.abs(residual))),
        "rmse": float(np.sqrt(np.mean(residual**2))),
    }


def window_hit_rate(
    targets: np.ndarray, y: np.ndarray, prediction: np.ndarray
) -> tuple[float | None, int]:
    dates = np.array(
        [
            datetime.fromtimestamp(float(t), UTC).astimezone(TALLINN).date()
            for t in targets
        ]
    )
    hits, total = 0, 0
    for day in sorted(set(dates)):
        indices = np.flatnonzero(dates == day)
        indices = indices[np.argsort(targets[indices])]
        if len(indices) != len(day_hours(day)) or not np.all(
            np.diff(targets[indices]) == 3600
        ):
            continue
        actual = np.convolve(y[indices], np.ones(3) / 3, mode="valid")
        predicted = np.convolve(prediction[indices], np.ones(3) / 3, mode="valid")
        if not np.all(np.isfinite(predicted)):
            continue
        chosen = int(np.argmin(predicted))
        hits += bool(actual[chosen] <= np.min(actual) + 1e-8)
        total += 1
    return (hits / total if total else None), total


def horizon_metrics(rows: dict[str, np.ndarray]) -> list[dict]:
    output = []
    for horizon in range(1, 8):
        mask = rows["horizon"] == horizon
        subset = {key: value[mask] for key, value in rows.items()}
        point = errors(subset["y"], subset["p50"])
        yesterday = errors(subset["y"], subset["yesterday"])
        week = errors(subset["y"], subset["week"])
        hit, days = window_hit_rate(subset["target"], subset["y"], subset["p50"])
        b1_hit, _ = window_hit_rate(subset["target"], subset["y"], subset["yesterday"])
        b7_hit, _ = window_hit_rate(subset["target"], subset["y"], subset["week"])
        n = len(subset["y"])
        coverage = (
            float(
                np.mean((subset["y"] >= subset["p10"]) & (subset["y"] <= subset["p90"]))
            )
            if n
            else None
        )
        beats = bool(
            n >= 24 * 330
            and days >= 330
            and all(
                point[key] < min(yesterday[key], week[key]) for key in ("mae", "rmse")
            )
            and hit is not None
            and b1_hit is not None
            and b7_hit is not None
            and hit >= max(b1_hit, b7_hit)
        )
        output.append(
            {
                "horizon": horizon,
                "samples": n,
                "days": days,
                **point,
                "coverageP10P90": coverage,
                "cheapest3hHitRate": hit,
                "yesterday": {**yesterday, "cheapest3hHitRate": b1_hit},
                "lastWeek": {**week, "cheapest3hHitRate": b7_hit},
                "beatsBothBaselines": beats,
                "deployedEngine": "lightgbm"
                if beats
                else "baseline"
                if n
                else "unavailable",
            }
        )
    return output


def admission(
    metrics: list[dict], recent: list[dict], incumbent_recent: list[dict] | None = None
) -> tuple[list[int], dict]:
    allowed, reasons = [], {}
    for row in metrics:
        h = row["horizon"]
        last = next(r for r in recent if r["horizon"] == h)
        reason = None
        if (
            not row["beatsBothBaselines"]
            or row.get("cheapest3hHitRate") is None
            or any(
                row["cheapest3hHitRate"] < row[key]["cheapest3hHitRate"]
                for key in ("yesterday", "lastWeek")
            )
        ):
            reason = "DOES_NOT_BEAT_BOTH_BASELINES"
        elif (
            last["samples"] < 24 * 20
            or last["mae"] is None
            or any(
                last[key] > min(last["yesterday"][key], last["lastWeek"][key])
                for key in ("mae", "rmse")
            )
        ):
            reason = "RECENT_BASELINE_REGRESSION"
        elif incumbent_recent:
            old = next((r for r in incumbent_recent if r["horizon"] == h), None)
            if (
                old
                and old["mae"] is not None
                and any(last[key] > old[key] for key in ("mae", "rmse"))
            ):
                reason = "RECENT_INCUMBENT_REGRESSION"
        if reason:
            reasons[str(h)] = reason
        else:
            allowed.append(h)
    return allowed, reasons
