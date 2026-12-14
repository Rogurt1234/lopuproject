"""Local operator training command; artifacts contain real evaluations only."""

import argparse
import json
from pathlib import Path

from .training import train

parser = argparse.ArgumentParser()
parser.add_argument("dataset", help="SHA-256 dataset ID produced by the Node exporter")
args = parser.parse_args()
if len(args.dataset) != 64 or any(c not in "0123456789abcdef" for c in args.dataset):
    parser.error("dataset must be a SHA-256 ID")
result = train(
    Path(__file__).resolve().parents[1] / "var",
    args.dataset,
    progress=lambda value: print(json.dumps(value), flush=True),
)
print(
    json.dumps({key: value for key, value in result.items() if key != "report"}),
    flush=True,
)
