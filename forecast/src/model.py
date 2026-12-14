"""LightGBM median, explicit tail classifiers and prior-only residual quantiles."""

from __future__ import annotations

import json
from pathlib import Path

import lightgbm as lgb
import numpy as np

from .features import PRICE_FEATURES, WEATHER_POINTS

PARAMETERS = {
    "objective": "regression_l1",
    "metric": "l1",
    "learning_rate": 0.045,
    "num_leaves": 31,
    "min_data_in_leaf": 100,
    "feature_fraction": 0.9,
    "bagging_fraction": 0.9,
    "bagging_freq": 1,
    "lambda_l2": 2.0,
    "verbosity": -1,
    "num_threads": 4,
    "deterministic": True,
    "force_col_wise": True,
    "seed": 41,
}
ROUNDS = 260


def fit_models(x: np.ndarray, y: np.ndarray) -> dict:
    median = lgb.train(PARAMETERS, lgb.Dataset(x, label=y), num_boost_round=ROUNDS)
    models: dict = {"median": median}
    for name, labels in (("negative", y < 0), ("spike", y >= 200)):
        if np.count_nonzero(labels) < 20 or np.count_nonzero(~labels) < 20:
            models[name] = float(np.mean(labels))
        else:
            params = {
                **PARAMETERS,
                "objective": "binary",
                "metric": "binary_logloss",
                "num_leaves": 15,
            }
            models[name] = lgb.train(
                params, lgb.Dataset(x, label=labels.astype(float)), num_boost_round=100
            )
    return models


def point_and_risk(models: dict, x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    expected = models["median"].num_feature()
    if x.shape[1] != expected:
        if expected != PRICE_FEATURES or x.shape[1] != PRICE_FEATURES + 5 * len(
            WEATHER_POINTS
        ):
            raise ValueError("Incompatible feature version")
        x = x[:, :expected]
    point = models["median"].predict(x, num_threads=4)
    risks = []
    for name in ("negative", "spike"):
        model = models[name]
        risks.append(
            model.predict(x, num_threads=4)
            if not isinstance(model, float)
            else np.full(len(x), model)
        )
    # These are routing categories, not advertised calibrated probabilities.
    risk = np.where(risks[1] >= 0.1, 2, np.where(risks[0] >= 0.1, 1, 0))
    return point, risk


def calibrate(
    y: np.ndarray, point: np.ndarray, horizons: np.ndarray, risk: np.ndarray
) -> dict:
    residual = y - point
    result = {}
    for horizon in range(1, 8):
        mask = horizons == horizon
        if np.count_nonzero(mask) < 48:
            continue
        for group in (-1, 0, 1, 2):
            selected = mask if group == -1 else mask & (risk == group)
            if np.count_nonzero(selected) < (48 if group == -1 else 120):
                continue
            low, high = np.quantile(residual[selected], [0.1, 0.9])
            result[f"{horizon}:{group}"] = [
                float(min(low, 0)),
                float(max(high, 0)),
                int(np.count_nonzero(selected)),
            ]
    return result


def bands(
    point: np.ndarray, horizons: np.ndarray, risk: np.ndarray, calibration: dict
) -> np.ndarray:
    output = np.empty((len(point), 3))
    for i, (median, horizon, group) in enumerate(
        zip(point, horizons, risk, strict=True)
    ):
        limits = calibration.get(f"{horizon}:{group}", calibration.get(f"{horizon}:-1"))
        if limits is None:
            output[i] = [np.nan, np.nan, np.nan]
        else:
            output[i] = [median + limits[0], median, median + limits[1]]
    return output


def save_models(models: dict, directory: Path) -> None:
    constants = {}
    for name, model in models.items():
        if isinstance(model, float):
            constants[name] = model
        else:
            model.save_model(str(directory / (name + ".txt")))
    (directory / "constants.json").write_text(json.dumps(constants), encoding="utf-8")


def load_models(directory: Path) -> dict:
    constants = json.loads((directory / "constants.json").read_text(encoding="utf-8"))
    return {
        name: constants[name]
        if name in constants
        else lgb.Booster(model_file=str(directory / (name + ".txt")))
        for name in ("median", "negative", "spike")
    }
