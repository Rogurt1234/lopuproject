"""Use installed OpenNMT packages only; never fetch models at request time."""

from __future__ import annotations

import importlib
import importlib.metadata
import os
import re
import threading
import time
from collections import OrderedDict
from typing import Protocol


class ModelUnavailable(Exception):
    pass


class Engine(Protocol):
    def snapshot(self) -> tuple[str | None, list[tuple[str, str]]]: ...

    def translate(self, texts: list[str], source: str, target: str) -> list[str]: ...


class InstalledTranslation(Protocol):
    def translate(self, text: str) -> str: ...


def sentences(text: str) -> list[str]:
    return [part.strip() for part in re.split(r"(?<=[.!?…])\s+|\n+", text) if part.strip()]


def cpu_threads(name: str, default: int) -> int:
    try:
        return max(1, min(8, int(os.getenv(name, str(default)))))
    except ValueError:
        return default


class PackageTranslation:
    """Use package tokenizers/CTranslate2 directly, avoiding SDK sentence-model downloads."""

    def __init__(self, package) -> None:
        self.package = package
        self.translator = None

    def translate(self, text: str) -> str:
        if self.translator is None:
            runtime = importlib.import_module("ctranslate2")
            self.translator = runtime.Translator(
                str(self.package.package_path / "model"),
                device="cpu",
                inter_threads=cpu_threads("ARGOS_INTER_THREADS", 1),
                intra_threads=cpu_threads("ARGOS_INTRA_THREADS", 2),
                compute_type="int8",
            )
        parts = sentences(text)
        if not parts:
            raise ModelUnavailable
        tokens = [self.package.tokenizer.encode(part) for part in parts]
        if any(not value or len(value) > 1024 for value in tokens):
            raise ModelUnavailable
        prefix = self.package.target_prefix
        results = self.translator.translate_batch(
            tokens,
            target_prefix=[[prefix]] * len(tokens) if prefix else None,
            beam_size=4,
            max_decoding_length=1024,
            replace_unknowns=True,
        )
        if len(results) != len(parts):
            raise ModelUnavailable
        values = []
        for result in results:
            value = self.package.tokenizer.decode(result.hypotheses[0])
            if prefix and value.startswith(prefix):
                value = value[len(prefix) :]
            values.append(value.strip())
        return " ".join(values)


class PivotTranslation:
    def __init__(self, first: InstalledTranslation, second: InstalledTranslation) -> None:
        self.first, self.second = first, second

    def translate(self, text: str) -> str:
        intermediate = self.first.translate(text)
        if not 1 <= len(intermediate) <= 8000:
            raise ModelUnavailable
        return self.second.translate(intermediate)


class ArgosEngine:
    def __init__(self) -> None:
        os.environ["ARGOS_MODEL_PROVIDER"] = "OPENNMT"
        os.environ["ARGOS_CHUNK_TYPE"] = "NONE"
        os.environ["ARGOS_DEBUG"] = "0"
        os.environ.setdefault("ARGOS_DEVICE_TYPE", "cpu")
        os.environ.setdefault("ARGOS_INTER_THREADS", "1")
        os.environ.setdefault("ARGOS_INTRA_THREADS", "2")
        self._lock = threading.RLock()
        self._refreshed: float | None = None
        self._signature: tuple | None = None
        self._version: str | None = None
        self._translations: dict[tuple[str, str], InstalledTranslation] = {}
        self._cache: OrderedDict[tuple[str, str, str], str] = OrderedDict()

    def _refresh(self) -> None:
        if self._refreshed is not None and time.monotonic() - self._refreshed < 60:
            return
        self._refreshed = time.monotonic()
        try:
            library = importlib.import_module("argostranslate.package")
            packages = [
                package
                for package in library.get_installed_packages()
                if package.type == "translate"
                and package.from_code in {"et", "en", "ru"}
                and package.to_code in {"et", "en", "ru"}
                and (package.package_path / "model").is_dir()
                and hasattr(package, "tokenizer")
            ]
            self._version = importlib.metadata.version("argostranslate")
            signature = tuple(sorted((str(p.package_path), p.package_version) for p in packages))
            if signature == self._signature:
                return
            self._signature = signature
            result: dict[tuple[str, str], InstalledTranslation] = {}
            for package in sorted(packages, key=lambda p: str(p.package_path)):
                result[(package.from_code, package.to_code)] = PackageTranslation(package)
            for source, target in [("et", "ru"), ("ru", "et")]:
                if (
                    (source, target) not in result
                    and (source, "en") in result
                    and ("en", target) in result
                ):
                    result[(source, target)] = PivotTranslation(
                        result[(source, "en")], result[("en", target)]
                    )
            self._translations = {
                key: value
                for key, value in result.items()
                if key[1] in {"et", "ru"} and key[0] != key[1]
            }
            self._cache.clear()
        except (
            ImportError,
            OSError,
            RuntimeError,
            ValueError,
            importlib.metadata.PackageNotFoundError,
        ):
            self._version = None
            self._translations = {}

    def snapshot(self) -> tuple[str | None, list[tuple[str, str]]]:
        with self._lock:
            self._refresh()
            return self._version, sorted(self._translations)

    def _one(self, text: str, source: str, target: str) -> str:
        with self._lock:
            self._refresh()
            key = (text, source, target)
            if key in self._cache:
                result = self._cache.pop(key)
                self._cache[key] = result
                return result
            translation = self._translations.get((source, target))
        if translation is None:
            raise ModelUnavailable
        result = translation.translate(text)
        if not isinstance(result, str) or not 1 <= len(result) <= 8000:
            raise ModelUnavailable
        with self._lock:
            self._cache[key] = result
            while len(self._cache) > 256:
                self._cache.popitem(last=False)
        return result

    def translate(self, texts: list[str], source: str, target: str) -> list[str]:
        return [self._one(text, source, target) for text in texts]
