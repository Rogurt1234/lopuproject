"""Explicit installed-weight acceptance; normal tests never download models."""

import os
import secrets
import socket
import urllib.request
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from hommik_translation.app import Settings, create_app


@pytest.mark.skipif(
    os.getenv("RUN_NATIVE_TRANSLATION_TESTS") != "1",
    reason="Requires explicit installed-model acceptance with four reviewed packages.",
)
def test_installed_models_translate_direct_and_pivot_without_external_network(monkeypatch):
    models = Path(__file__).resolve().parents[1] / "models"
    monkeypatch.setenv("ARGOS_PACKAGES_DIR", os.getenv("ARGOS_PACKAGES_DIR", str(models)))
    attempts = []
    original_connect, original_dns = socket.socket.connect, socket.getaddrinfo

    def connect(connection, address):
        if isinstance(address, tuple) and address[0] not in {"127.0.0.1", "::1", "localhost"}:
            attempts.append("connect")
            raise RuntimeError("External network blocked during model acceptance")
        return original_connect(connection, address)

    def dns(host, *args, **kwargs):
        if host not in {"127.0.0.1", "::1", "localhost", None}:
            attempts.append("dns")
            raise RuntimeError("External DNS blocked during model acceptance")
        return original_dns(host, *args, **kwargs)

    def download(*_args, **_kwargs):
        attempts.append("download")
        raise RuntimeError("Request-time model download blocked")

    monkeypatch.setattr(socket.socket, "connect", connect)
    monkeypatch.setattr(socket, "getaddrinfo", dns)
    monkeypatch.setattr(urllib.request, "urlopen", download)
    token = secrets.token_urlsafe(40)
    cases = [
        ("en", "et", "The train arrives in Tallinn."),
        ("en", "ru", "The sea is calm."),
        ("et", "ru", "Rong saabub Tallinna."),
        ("ru", "et", "Поезд прибывает в Таллинн."),
    ]
    # Omitting engine constructs the real production adapter, with no fixture injection.
    with TestClient(create_app(settings=Settings(token))) as client:
        assert client.get("/health").status_code == 401
        headers = {"Authorization": "Bearer " + token}
        health = client.get("/health", headers=headers)
        assert health.status_code == 200 and health.json()["available"]
        assert len(health.json()["pairs"]) == 4
        for source, target, text in cases:
            response = client.post(
                "/translate",
                headers=headers,
                json={"texts": [text], "source": source, "target": target},
            )
            assert response.status_code == 200, response.text
            data = response.json()
            assert data["provider"] == "argos"
            assert len(data["translations"]) == 1
            assert data["translations"][0] and data["translations"][0] != text
    assert not attempts
