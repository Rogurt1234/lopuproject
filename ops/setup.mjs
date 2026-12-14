import { spawnSync } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import { ensurePythonPip } from "./python-environment.mjs";
import { developmentDatabase } from './development-database.mjs';
import { findPython } from "./find-python.mjs";
const root = path.resolve(import.meta.dirname, "..");
const npm = process.env.npm_execpath;
if (!npm) throw new Error("Run npm run setup from the repository root");
function run(command, args, directory = root, env = process.env) {
  const result = spawnSync(command, args, {
    cwd: directory,
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Setup step failed: " + args[0]);
}
const exists = (file) =>
  access(file).then(
    () => true,
    () => false,
  );
const directories = [root, path.join(root, "backend")];
const frontend = path.join(root, "frontend");
const hasFrontend = await exists(path.join(frontend, "package.json"));
if (!hasFrontend)
  console.log(
    "Frontend package is not checked out; preparing the backend and forecast only.",
  );
async function install(directory) {
  const action = (await exists(path.join(directory, "package-lock.json")))
    ? "ci"
    : "install";
  run(process.execPath, [npm, action, "--no-fund", "--no-audit"], directory);
}
for (const directory of directories) await install(directory);
run(process.execPath, [npm, "run", "client:build"]);
if (hasFrontend) await install(frontend);
const database = await developmentDatabase();
try {
  run(process.execPath, ['scripts/setup-real.mjs'], path.join(root, 'backend'), database.env);
  await database.migrateEnvironment();
} finally { await database.stop(); }
const forecast = path.join(root, "forecast");
const python = path.join(
  forecast,
  ".venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
if (
  !(await access(python).then(
    () => true,
    () => false,
  ))
) {
  const interpreter = await findPython();
  if (!interpreter) {
    console.warn(
      "Backend ready. Forecast unavailable: install Python >=3.12 or set HOMMIK_PYTHON to its executable, then rerun setup.",
    );
    process.exit(0);
  }
  console.log(`Creating the forecast environment with ${interpreter.version}.`);
  run(
    interpreter.command,
    [...interpreter.args, "-m", "venv", ".venv"],
    forecast,
  );
}
ensurePythonPip(python);
run(
  python,
  ["-m", "pip", "install", "--require-hashes", "-r", "requirements.txt"],
  forecast,
);
console.log(
  "Ready. Run npm run dev:all. Optional credentials are listed by npm --prefix backend run doctor.",
);
