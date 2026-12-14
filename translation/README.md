# Hommik private translation worker

The optional FastAPI worker translates public RSS titles/summaries using installed Argos OpenNMT packages and CTranslate2 on CPU. The Node backend owns caching, provider failover and the public contract. Original articles are never overwritten. There is no fixture fallback, arbitrary URL fetching, LLM or request-time model installation.

Python 3.11+ is required. Create a separate virtual environment here, install `requirements-models.txt`, set a random `TRANSLATION_SERVICE_TOKEN` of at least32 characters, and point `ARGOS_PACKAGES_DIR` at an installed-package directory. Keep this service on a private interface/network. Set the same token and `TRANSLATION_LOCAL_URL=http://127.0.0.1:8020` in the backend. Run from this directory:

```sh
python -m venv .venv
# Activate the environment using your platform's standard command.
python -m pip install -r requirements-models.txt
python -m uvicorn hommik_translation.app:app --app-dir src --host 127.0.0.1 --port 8020 --limit-concurrency 16 --timeout-keep-alive 5 --no-access-log
```

All endpoints require `Authorization: Bearer <TRANSLATION_SERVICE_TOKEN>`. `GET /health` reports installed source/target pairs and a missing-model reason. `POST /translate` accepts JSON containing the target language and a batch of public text. Missing models/library return503; a busy inference slot returns429 with Retry-After. Requests have a256KiB body cap, at most40 texts/40,000 total characters, and one inference thread. An HTTP timeout keeps that slot occupied until the actual inference completes. Restart the process if a native inference hangs permanently; queued work cannot multiply native workers. Uvicorn limits concurrent requests to16.

Install models as an explicit operator maintenance step after freeing storage and checking each package's notices. The verified official index is https://github.com/argosopentech/argospm-index. The four1.9 packages en→et, en→ru, et→en and ru→en total approximately634MiB compressed, plus unpacking/runtime dependencies. Installing only en→et is sufficient for that pair; translating et↔ru additionally uses the installed English pivot packages and can lose nuance. Do not mount an untrusted package directory or install arbitrary user uploads. Retain the package metadata, licence notices and deployment hashes. Restart after replacing weights in place; newly added/removed package metadata is discovered within60seconds.

The adapter reads Argos package metadata/tokenizers and calls CTranslate2 directly. The SDK's1.11 `NONE` sentence mode is declared but unsupported in its translation implementation, and other modes may fetch sentence models. Hommik uses a small local punctuation/newline splitter instead. It retains decimal numbers, bounds input tokens, uses int8 CPU inference and limits thread counts to1..8. Abbreviations and the English pivot are known quality limitations; translated output always carries a machine-translation notice. CPU/runtime/package compatibility and quality require actual installed-model acceptance.

`TRANSLATION_INFERENCE_TIMEOUT_SECONDS` defaults7 (0.01..60); backend requests are independently bounded and reserve time for the optional local fallback. `ARGOS_INTER_THREADS` defaults1 and `ARGOS_INTRA_THREADS`2. The worker forces the local provider/debug configuration even if ambient Argos settings request a remote service. `Dockerfile` installs runtime dependencies but includes no model weights. Run its image on a private Docker network with a read-only model volume and a writable private home, injecting the token as a secret. No public host port is required for a containerized backend.

For protocol/adapter tests without heavy weights, install `requirements-dev.txt` in a separate environment and run:

```sh
python -m pytest -q
python -m ruff check src tests
python -m ruff format --check src tests
```

