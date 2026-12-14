import { spawnSync } from "node:child_process";
import { access, readdir } from "node:fs/promises";
import path from "node:path";

const exists = (file) =>
  access(file).then(
    () => true,
    () => false,
  );

export async function findPython({
  environment = process.env,
  platform = process.platform,
  run = spawnSync,
} = {}) {
  const candidates = [];
  if (environment.HOMMIK_PYTHON)
    candidates.push({ command: environment.HOMMIK_PYTHON, args: [] });
  else {
    for (const directory of (environment.PATH ?? environment.Path ?? "").split(
      platform === "win32" ? ";" : ":",
    )) {
      if (!directory || /[\\/]WindowsApps(?:[\\/]|$)/i.test(directory))
        continue;
      for (const name of platform === "win32"
        ? ["py.exe", "python3.exe", "python.exe"]
        : ["python3", "python"]) {
        const command = path.join(directory, name);
        if (await exists(command))
          candidates.push({
            command,
            args: name === "py.exe" ? ["-3.12"] : [],
          });
      }
    }
    if (platform === "win32") {
      const roots = [
        environment.APPDATA && path.join(environment.APPDATA, "uv/python"),
        environment.LOCALAPPDATA &&
          path.join(environment.LOCALAPPDATA, "Programs/Python"),
      ].filter(Boolean);
      for (const root of roots) {
        const names = await readdir(root).catch(() => []);
        for (const name of names
          .filter((name) => /^(cpython-3\.\d+-|Python3\d)/i.test(name))
          .sort()
          .reverse()
          .slice(0, 20)) {
          const command = path.join(root, name, "python.exe");
          if (await exists(command)) candidates.push({ command, args: [] });
        }
      }
    }
  }
  for (const candidate of candidates) {
    const result = run(candidate.command, [...candidate.args, "--version"], {
      encoding: "utf8",
      timeout: 5000,
      windowsHide: true,
    });
    const match = /Python\s+(\d+)\.(\d+)\.(\d+)/.exec(
      (result.stdout ?? "") + (result.stderr ?? ""),
    );
    if (
      result.status === 0 &&
      match &&
      Number(match[1]) === 3 &&
      Number(match[2]) >= 12
    )
      return { ...candidate, version: match[0] };
  }
  if (environment.HOMMIK_PYTHON)
    throw new Error(
      "HOMMIK_PYTHON must name a working Python >=3.12 executable.",
    );
  return null;
}
