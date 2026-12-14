"""Export measured candidate evidence without changing immutable artifacts."""

import hashlib
import json
from pathlib import Path

from .evaluation import admission

root = Path(__file__).resolve().parents[1]
directory = max((root / "var/models").glob("lgbm-*"), key=lambda path: path.name)
report = json.loads((directory / "report.json").read_text(encoding="utf-8"))
allowed, reasons = admission(report["metrics"], report["recent30"])
for row in report["metrics"]:
    row["beatsBothBaselines"] = row["horizon"] in allowed
    row["deployedEngine"] = "lightgbm" if row["horizon"] in allowed else "baseline"
report["allowedHorizons"] = allowed
report["reasons"] = reasons
report["qualificationPolicy"] = (
    "MAE/RMSE beat both baselines; window hit rate does not regress; prior-only recent error gate"
)
report["warnings"] = list(dict.fromkeys(report["warnings"] + ["P10_P90_UNDERCOVERAGE"]))
digest = hashlib.sha256()
for artifact in sorted(directory.iterdir()):
    digest.update(artifact.name.encode())
    digest.update(artifact.read_bytes())
report["artifactHash"] = digest.hexdigest()
destination = root.parent / "backend/verification/forecast-backtest-v9.json"
destination.write_text(
    json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
    encoding="utf-8",
)
print(
    json.dumps(
        {"path": str(destination), "allowedHorizons": allowed, "reasons": reasons}
    )
)
