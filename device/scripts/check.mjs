import { readdir, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  files = [];
async function walk(dir) {
  for (const name of await readdir(dir, { withFileTypes: true })) {
    if (["build", "dist", "node_modules"].includes(name.name)) continue;
    const file = path.join(dir, name.name);
    if (name.isDirectory()) await walk(file);
    else files.push(file);
  }
}
await walk(root);
for (const file of files) {
  if (file.endsWith(".mjs"))
    execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
  if (file.endsWith(".json")) JSON.parse(await readFile(file, "utf8"));
  if (file.endsWith(".sh") || path.basename(file) === "autostart") {
    const bash =
      process.platform === "win32"
        ? "C:/Program Files/Git/bin/bash.exe"
        : "bash";
    execFileSync(bash, ["-n", file.replaceAll("\\", "/")], {
      stdio: "inherit",
    });
  }
}
console.log(
  `Checked ${files.length} device files; no Pi hardware commands executed.`,
);
