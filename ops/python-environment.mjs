import { spawnSync } from "node:child_process";

export function ensurePythonPip(python) {
  const check = spawnSync(python, ["-m", "pip", "--version"], {
    stdio: "ignore",
    windowsHide: true,
    timeout: 15000,
  });
  if (check.status === 0) return;
  if (check.error) throw check.error;
  const bootstrap = spawnSync(python, ["-m", "ensurepip", "--upgrade"], {
    stdio: "inherit",
    windowsHide: true,
    timeout: 60000,
  });
  if (bootstrap.error) throw bootstrap.error;
  if (bootstrap.status !== 0)
    throw new Error(
      "Forecast Python has no pip/ensurepip. Install Python 3.12 with venv support and rerun npm run setup.",
    );
}
