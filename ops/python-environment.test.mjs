import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { ensurePythonPip } from "./python-environment.mjs";

const root = path.resolve(import.meta.dirname, "..");
test(
  "bootstraps an actual pip-less virtual environment without a network",
  { timeout: 60000 },
  async (t) => {
    const candidates = [
      process.env.HOMMIK_TEST_PYTHON,
      path.join(
        root,
        "forecast/.venv",
        process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
      ),
      "python3",
    ].filter(Boolean);
    const python = candidates.find(
      (candidate) =>
        spawnSync(candidate, ["-B", "-c", "import ensurepip, venv"], {
          windowsHide: true,
          timeout: 10000,
        }).status === 0,
    );
    if (!python)
      return t.skip(
        "Python with ensurepip is required; set HOMMIK_TEST_PYTHON.",
      );
    const directory = await mkdtemp(path.join(root, "backend/.test-python-"));
    try {
      const created = spawnSync(
        python,
        ["-m", "venv", "--without-pip", directory],
        {
          windowsHide: true,
          timeout: 20000,
          encoding: "utf8",
        },
      );
      assert.equal(created.status, 0, created.stderr);
      const executable = path.join(
        directory,
        process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
      );
      assert.notEqual(
        spawnSync(executable, ["-m", "pip", "--version"]).status,
        0,
      );
      ensurePythonPip(executable);
      ensurePythonPip(executable);
      const installed = spawnSync(executable, ["-m", "pip", "check"], {
        encoding: "utf8",
      });
      assert.equal(installed.status, 0, installed.stderr);
    } finally {
      assert.ok(directory.startsWith(path.join(root, "backend/.test-python-")));
      await rm(directory, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 100,
      });
    }
  },
);

test("reports a missing Python executable", () => {
  assert.throws(
    () =>
      ensurePythonPip(
        path.join(root, "backend/.test-python-missing/executable"),
      ),
    {
      code: "ENOENT",
    },
  );
});
