import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from hommik_translation.app import Settings, TranslationRequest, TranslationResponse, create_app
from hommik_translation.engine import ArgosEngine, ModelUnavailable

TOKEN = "isolated-translation-test-secret-32-characters"
AUTH = {"Authorization": "Bearer " + TOKEN}
FIXTURE = json.loads((Path(__file__).parent / "fixtures" / "protocol.json").read_text("utf-8"))


class FixedEngine:
    def snapshot(self):
        return "test-installed-engine", [("en", "et")]

    def translate(self, texts, source, target):
        assert source == "en" and target == "et"
        return FIXTURE["response"]["translations"][: len(texts)]


def test_exact_fixture_and_private_authority():
    TranslationRequest.model_validate(FIXTURE["input"])
    TranslationResponse.model_validate(FIXTURE["response"])
    with TestClient(create_app(FixedEngine(), Settings(TOKEN))) as client:
        assert client.get("/health").status_code == 401
        assert client.post("/translate", json=FIXTURE["input"]).status_code == 401
        health = client.get("/health", headers=AUTH).json()
        assert health["available"] is True
        assert health["pairs"] == [{"source": "en", "target": "et"}]
        result = client.post("/translate", headers=AUTH, json=FIXTURE["input"])
        assert result.status_code == 200
        assert result.json() == FIXTURE["response"]
        assert TOKEN not in result.text


@pytest.mark.parametrize(
    "change",
    [
        {"texts": []},
        {"texts": ["x"] * 41},
        {"texts": ["x" * 2001]},
        {"texts": ["x" * 2000] * 21},
        {"texts": [1]},
        {"source": "und"},
        {"target": "en"},
        {"url": "https://example.com/"},
    ],
)
def test_input_limits_never_echo_text(change):
    with TestClient(create_app(FixedEngine(), Settings(TOKEN))) as client:
        result = client.post("/translate", headers=AUTH, json={**FIXTURE["input"], **change})
        assert result.status_code == 400
        assert result.json()["error"]["code"] == "VALIDATION_ERROR"
        assert "The train" not in result.text


def test_missing_token_is_unavailable_without_attempting_models():
    with TestClient(create_app(FixedEngine(), Settings(""))) as client:
        response = client.get("/health")
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "NOT_CONFIGURED"


def test_missing_pair_and_missing_library_are_honest(monkeypatch):
    class EmptyEngine(FixedEngine):
        def snapshot(self):
            return None, []

    with TestClient(create_app(EmptyEngine(), Settings(TOKEN))) as client:
        assert client.get("/health", headers=AUTH).json() == FIXTURE["health"]
        result = client.post("/translate", headers=AUTH, json=FIXTURE["input"])
        assert result.status_code == 503
        assert result.json()["error"]["code"] == "MODEL_NOT_INSTALLED"

    def absent(_name):
        raise ModuleNotFoundError("argostranslate")

    monkeypatch.setattr("hommik_translation.engine.importlib.import_module", absent)
    engine = ArgosEngine()
    assert engine.snapshot() == (None, [])
    with pytest.raises(ModelUnavailable):
        engine.translate(["hello"], "en", "et")


def test_byte_limit_and_malformed_json():
    with TestClient(create_app(FixedEngine(), Settings(TOKEN))) as client:
        result = client.post("/translate", headers=AUTH, content=b"x" * (256 * 1024 + 1))
        assert result.status_code == 413
        assert result.json()["error"]["code"] == "BODY_TOO_LARGE"
        assert client.post("/translate", headers=AUTH, content=b"{").status_code == 400


def test_timeout_keeps_the_only_worker_slot_until_inference_finishes():
    release, started = threading.Event(), threading.Event()

    class SlowEngine(FixedEngine):
        def translate(self, texts, source, target):
            started.set()
            release.wait(5)
            return super().translate(texts, source, target)

    try:
        with TestClient(create_app(SlowEngine(), Settings(TOKEN, 0.02))) as client:
            first = client.post("/translate", headers=AUTH, json=FIXTURE["input"])
            assert started.is_set()
            assert first.status_code == 503
            assert first.json()["error"]["code"] == "TRANSLATION_TIMEOUT"
            second = client.post("/translate", headers=AUTH, json=FIXTURE["input"])
            assert second.status_code == 429
            assert second.headers["retry-after"] == "1"
            release.set()
            for _ in range(50):
                result = client.post("/translate", headers=AUTH, json=FIXTURE["input"])
                if result.status_code == 200:
                    break
                time.sleep(0.01)
            assert result.status_code == 200
    finally:
        release.set()


def test_only_one_inference_runs_under_concurrent_requests():
    entered, release = threading.Event(), threading.Event()

    class GatedEngine(FixedEngine):
        def translate(self, texts, source, target):
            entered.set()
            release.wait(5)
            return super().translate(texts, source, target)

    try:
        with (
            TestClient(create_app(GatedEngine(), Settings(TOKEN))) as client,
            ThreadPoolExecutor(max_workers=1) as pool,
        ):
            pending = pool.submit(client.post, "/translate", headers=AUTH, json=FIXTURE["input"])
            assert entered.wait(1)
            assert client.post("/translate", headers=AUTH, json=FIXTURE["input"]).status_code == 429
            release.set()
            assert pending.result().status_code == 200
    finally:
        release.set()


def test_offline_provider_configuration_is_enforced(monkeypatch):
    monkeypatch.setenv("ARGOS_MODEL_PROVIDER", "OPENAI")
    monkeypatch.setenv("ARGOS_CHUNK_TYPE", "SPACY")
    monkeypatch.setenv("ARGOS_DEBUG", "1")
    ArgosEngine()
    import os

    assert os.environ["ARGOS_MODEL_PROVIDER"] == "OPENNMT"
    assert os.environ["ARGOS_CHUNK_TYPE"] == "NONE"
    assert os.environ["ARGOS_DEBUG"] == "0"


def test_invalid_inference_does_not_return_a_fake_translation():
    class WrongEngine(FixedEngine):
        def translate(self, texts, source, target):
            return []

    with TestClient(create_app(WrongEngine(), Settings(TOKEN))) as client:
        result = client.post("/translate", headers=AUTH, json=FIXTURE["input"])
        assert result.status_code == 503
        assert result.json()["error"]["code"] == "TRANSLATION_FAILED"
