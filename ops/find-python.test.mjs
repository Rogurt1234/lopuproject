import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { findPython } from "./find-python.mjs";

test("rejects an explicitly configured obsolete Python without silently choosing another", async () => {
  await assert.rejects(
    findPython({
      environment: { HOMMIK_PYTHON: "explicit-python" },
      run: () => ({ status: 0, stdout: "Python 3.11.9" }),
    }),
    /HOMMIK_PYTHON/,
  );
});

test("finds an installed uv interpreter without launching Microsoft Store aliases or downloading Python", async () => {
  const parent = path.resolve(import.meta.dirname, "../backend"),
    directory = await mkdtemp(path.join(parent, ".test-python-discovery-"));
  const calls = [];
  try {
    const aliases = path.join(directory, "WindowsApps"),
      appdata = path.join(directory, "AppData"),
      installed = path.join(
        appdata,
        "uv/python/cpython-3.12-windows-x86_64-none",
      );
    await mkdir(aliases, { recursive: true });
    await mkdir(installed, { recursive: true });
    await writeFile(path.join(aliases, "python.exe"), "");
    await writeFile(path.join(installed, "python.exe"), "");
    const found = await findPython({
      environment: { PATH: aliases, APPDATA: appdata },
      platform: "win32",
      run: (command, args) => {
        calls.push({ command, args });
        return { status: 0, stdout: "Python 3.12.16\n" };
      },
    });
    assert.equal(found.command, path.join(installed, "python.exe"));
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].args, ["--version"]);
    assert.ok(!calls[0].command.includes("WindowsApps"));
  } finally {
    assert.equal(path.dirname(directory), parent);
    assert.ok(path.basename(directory).startsWith(".test-python-discovery-"));
    await rm(directory, { recursive: true, force: true });
  }
});

test("reports an absent optional runtime without throwing or starting any command", async () => {
  let called = false;
  assert.equal(
    await findPython({
      environment: { PATH: "" },
      platform: "linux",
      run: () => {
        called = true;
        return { status: 1 };
      },
    }),
    null,
  );
  assert.equal(called, false);
});
