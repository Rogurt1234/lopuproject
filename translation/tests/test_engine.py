from pathlib import Path
from types import SimpleNamespace

import pytest

from hommik_translation.engine import ArgosEngine, ModelUnavailable, cpu_threads, sentences


def test_short_text_segmentation_is_local_and_preserves_numbers():
    assert sentences("Price 1.5 euros. Next hour?\nKeep this!") == [
        "Price 1.5 euros.",
        "Next hour?",
        "Keep this!",
    ]
    assert sentences(" \n ") == []


def installed_engine(monkeypatch, tmp_path: Path):
    packages, runtimes, calls = [], [], []

    class Tokenizer:
        def __init__(self, target):
            self.target = target

        def encode(self, text):
            return text.split()

        def decode(self, tokens):
            return self.target + ": " + " ".join(tokens)

    class Runtime:
        def __init__(self, model_path, **options):
            runtimes.append((model_path, options))

        def translate_batch(self, tokens, **options):
            calls.append((tokens, options))
            return [SimpleNamespace(hypotheses=[values]) for values in tokens]

    for source, target in [("en", "et"), ("en", "ru"), ("et", "en"), ("ru", "en")]:
        directory = tmp_path / (source + "-" + target)
        (directory / "model").mkdir(parents=True)
        packages.append(
            SimpleNamespace(
                type="translate",
                from_code=source,
                to_code=target,
                package_path=directory,
                package_version="test-installed-package",
                tokenizer=Tokenizer(target),
                target_prefix="",
            )
        )

    def imported(name):
        if name == "argostranslate.package":
            return SimpleNamespace(get_installed_packages=lambda: packages)
        if name == "ctranslate2":
            return SimpleNamespace(Translator=Runtime)
        raise AssertionError("Unexpected import, including network/sentence-model APIs: " + name)

    monkeypatch.setattr(
        "hommik_translation.engine.importlib.metadata.version", lambda _: "test-engine"
    )
    monkeypatch.setattr("hommik_translation.engine.importlib.import_module", imported)
    return ArgosEngine(), packages, runtimes, calls


def test_only_installed_models_are_advertised_and_runtime_is_lazy(monkeypatch, tmp_path):
    engine, packages, runtimes, calls = installed_engine(monkeypatch, tmp_path)
    assert engine.snapshot() == (
        "test-engine",
        [("en", "et"), ("en", "ru"), ("et", "ru"), ("ru", "et")],
    )
    assert not runtimes
    assert engine.translate(["Hello world."], "en", "et") == ["et: Hello world."]
    assert len(runtimes) == len(calls) == 1
    assert runtimes[0][1]["device"] == "cpu"
    assert engine.translate(["Hello world."], "en", "et") == ["et: Hello world."]
    assert len(calls) == 1
    with pytest.raises(ModelUnavailable):
        engine.translate(["Hello"], "xx", "et")
    packages.clear()
    engine._refreshed = None
    assert engine.snapshot() == ("test-engine", [])
    with pytest.raises(ModelUnavailable):
        engine.translate(["Hello world."], "en", "et")


def test_estonian_russian_pivot_and_bounded_cache(monkeypatch, tmp_path):
    engine, _packages, _runtimes, calls = installed_engine(monkeypatch, tmp_path)
    assert engine.translate(["Tere."], "et", "ru") == ["ru: en: Tere."]
    assert len(calls) == 2
    engine.translate([str(i) for i in range(260)], "en", "et")
    assert len(engine._cache) == 256


def test_cpu_thread_limits(monkeypatch):
    monkeypatch.setenv("ARGOS_INTER_THREADS", "99999")
    assert cpu_threads("ARGOS_INTER_THREADS", 1) == 8
    monkeypatch.setenv("ARGOS_INTER_THREADS", "invalid")
    assert cpu_threads("ARGOS_INTER_THREADS", 1) == 1
