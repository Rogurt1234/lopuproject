import os

os.environ["FORECAST_SERVICE_TOKEN"] = "private-test-token-" + "7" * 40
import numpy as np
from fastapi.testclient import TestClient

from src.app import TOKEN, app
from src.model import bands, calibrate

client = TestClient(app)
headers = {"Authorization": "Bearer " + TOKEN}


def test_internal_auth_schema_and_missing_model():
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/ready").json()["ready"] is True
    assert client.post("/predict", json={"datasetId": "0" * 64}).status_code == 401
    assert (
        client.post(
            "/train", headers=headers, json={"datasetId": "../../private"}
        ).status_code
        == 422
    )
    assert (
        client.post("/train", headers=headers, json={"datasetId": "0" * 64}).status_code
        == 404
    )
    assert (
        client.post(
            "/models/activate", headers=headers, json={"version": "../../private"}
        ).status_code
        == 422
    )
    assert client.get("/training/invalid", headers=headers).status_code == 404


def test_large_chunked_or_declared_json_is_rejected_before_parsing():
    assert (
        client.post("/train", headers=headers, content=b"x" * 4097).status_code == 413
    )
    assert (
        client.post(
            "/predict", headers=headers, content=iter([b"x" * 3000, b"y" * 3000])
        ).status_code
        == 413
    )


def test_residual_quantiles_keep_negative_prices_and_are_monotonic():
    y = np.tile(np.arange(-50, 50, dtype=float), 10)
    point = np.zeros(len(y))
    horizons = np.ones(len(y), dtype=int)
    risk = np.zeros(len(y), dtype=int)
    calibration = calibrate(y, point, horizons, risk)
    result = bands(np.array([-10.0]), np.array([1]), np.array([0]), calibration)[0]
    assert result[0] < result[1] < result[2]
    assert result[1] == -10
    coverage = np.mean((y >= calibration["1:0"][0]) & (y <= calibration["1:0"][1]))
    assert 0.79 <= coverage <= 0.81
