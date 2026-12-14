import { spawn } from "node:child_process";
export function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
        shell: false,
        windowsHide: true,
        env: { ...process.env, LC_ALL: "C" },
        stdio: ["pipe", "pipe", "pipe"],
      }),
      timer = setTimeout(
        () => child.kill("SIGKILL"),
        options.timeoutMs ?? 10000,
      );
    let stdout = "",
      stderr = "";
    child.stdout.on("data", (b) => {
      stdout += b;
      if (stdout.length > 1024 * 1024) child.kill("SIGKILL");
    });
    child.stderr.on("data", (b) => {
      stderr += b;
      if (stderr.length > 65536) child.kill("SIGKILL");
    });
    child.once("error", () => {
      clearTimeout(timer);
      reject(new Error("Hardware command is unavailable"));
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error("Hardware command failed"));
    });
    child.stdin.end(options.input ?? "");
  });
}
export function splitEscaped(line) {
  const values = [""];
  let escaped = false;
  for (const c of line) {
    if (escaped) {
      values[values.length - 1] += c;
      escaped = false;
    } else if (c === "\\") escaped = true;
    else if (c === ":") values.push("");
    else values[values.length - 1] += c;
  }
  return values;
}
