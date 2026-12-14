import { spawn } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const projectRoot = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(projectRoot, "backend/package.json"));
const { parse } = require("dotenv");
const { z } = require("zod");
const backendHealth = z.object({
  mode: z.literal("real"),
  database: z.enum(["ok", "error"]),
  upstreams: z.array(z.unknown()),
});
const forecastReady = z.object({
  ready: z.boolean(),
  modelLoaded: z.boolean(),
  training: z.boolean(),
});
const portSchema = z.coerce.number().int().min(1).max(65535);

async function probe(url, timeoutMs = 1500) {
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    const reader = response.body?.getReader(),
      chunks = [];
    let bytes = 0;
    if (!reader) return { response, text: "" };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 65536) {
        await reader.cancel();
        return { response, text: "" };
      }
      chunks.push(value);
    }
    return { response, text: Buffer.concat(chunks).toString("utf8") };
  } catch {
    return response ? { response, text: "" } : null;
  }
}
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function startDevService(
  service,
  { root = projectRoot, environment = process.env, output = console } = {},
) {
  if (!["backend", "frontend", "forecast"].includes(service))
    throw new Error("Unknown development service");
  const env = {
    ...parse(
      await readFile(path.join(root, "backend/.env"), "utf8").catch(() => ""),
    ),
    ...environment,
  };
  if (
    service === "frontend" &&
    !(await access(path.join(root, "frontend/package.json")).then(
      () => true,
      () => false,
    ))
  ) {
    output.warn(
      "Frontend package is not checked out; the API remains available for frontend development.",
    );
    return { exitCode: 0, reason: "FRONTEND_NOT_CHECKED_OUT" };
  }
  const optional = service === "forecast";
  let forecastUrl;
  if (optional) {
    if (env.FORECAST_ENABLED !== undefined && env.FORECAST_ENABLED !== "true") {
      output.warn(
        "Forecast disabled by FORECAST_ENABLED; API and UI remain available.",
      );
      return { exitCode: 0, reason: "FORECAST_DISABLED" };
    }
    try {
      forecastUrl = new URL(
        env.FORECAST_SERVICE_URL || "http://127.0.0.1:8010",
      );
      if (
        !["http:", "https:"].includes(forecastUrl.protocol) ||
        forecastUrl.username ||
        forecastUrl.password ||
        forecastUrl.search ||
        forecastUrl.hash ||
        forecastUrl.pathname !== "/"
      )
        throw new Error("Invalid URL");
    } catch {
      output.warn(
        "Forecast disabled: invalid FORECAST_SERVICE_URL; API and UI remain available.",
      );
      return { exitCode: 0, reason: "FORECAST_CONFIGURATION_INVALID" };
    }
  }
  const port = optional
    ? Number(forecastUrl.port || (forecastUrl.protocol === "https:" ? 443 : 80))
    : service === "frontend"
      ? 5173
      : portSchema.parse(env.PORT || 3001);
  const host = optional
    ? forecastUrl.hostname
    : service === "frontend"
      ? "localhost"
      : "127.0.0.1";
  const base = optional ? forecastUrl.origin : `http://${host}:${port}`;
  const existing = await probe(
    base + (service === "frontend" ? "/" : "/health"),
    service === "backend" ? 3500 : 1500,
  );
  if (existing) {
    let matches = false;
    if (existing.response.ok || existing.response.status === 503) {
      if (service === "backend")
        matches =
          backendHealth.safeParse(parseJson(existing.text)).success &&
          parseJson(existing.text).mode === "real";
      else if (service === "frontend")
        matches = /<title>\s*Hommik\b/i.test(existing.text);
      else {
        const ready = await probe(base + "/ready");
        matches =
          parseJson(existing.text)?.status === "ok" &&
          !!ready &&
          forecastReady.safeParse(parseJson(ready.text)).success;
      }
    }
    if (matches) {
      output.log(`Using the existing ${service} on ${host}:${port}`);
      return { exitCode: 0, reused: true };
    }
    if (optional) {
      output.warn(
        "Forecast unavailable: configured port is not a compatible forecast service; API and UI remain available.",
      );
      return { exitCode: 0, reason: "FORECAST_PORT_OCCUPIED" };
    }
    throw new Error(
      `${service} port ${port} is occupied by an incompatible service; stop it or correct the port.`,
    );
  }
  let command = process.execPath,
    args,
    cwd;
  if (optional) {
    if (
      !["localhost", "127.0.0.1", "[::1]"].includes(host) ||
      forecastUrl.protocol !== "http:"
    ) {
      output.warn(
        "Configured forecast service is unreachable; start that service separately. API and UI remain available.",
      );
      return { exitCode: 0, reason: "FORECAST_REMOTE_UNAVAILABLE" };
    }
    cwd = path.join(root, "forecast");
    command = path.join(
      cwd,
      ".venv",
      process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
    );
    if (
      !(await access(command).then(
        () => true,
        () => false,
      ))
    ) {
      output.warn(
        "Forecast Python environment missing; run npm run setup. API and UI remain available.",
      );
      return { exitCode: 0, reason: "FORECAST_ENVIRONMENT_MISSING" };
    }
    args = [
      "-m",
      "uvicorn",
      "src.app:app",
      "--host",
      host === "localhost" ? "127.0.0.1" : host.replaceAll(/[\[\]]/g, ""),
      "--port",
      String(port),
      "--workers",
      "1",
    ];
  } else {
    cwd = path.join(root, service);
    if (!env.npm_execpath) throw new Error("Launch through npm run dev:all");
    args = [env.npm_execpath, "run", "dev"];
    if (service === "frontend")
      env.VITE_API_PROXY_TARGET = `http://127.0.0.1:${portSchema.parse(env.PORT || 3001)}`;
  }
  const child = spawn(command, args, {
    cwd,
    env: { ...env, PYTHONUTF8: "1" },
    stdio: "inherit",
    windowsHide: true,
  });
  const stop = (signal) => child.kill(signal);
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  return new Promise((resolve) => {
    let error;
    child.once("error", (value) => {
      error = value;
    });
    child.once("close", (code) => {
      process.removeListener("SIGINT", stop);
      process.removeListener("SIGTERM", stop);
      if (error || code !== 0)
        output.warn(
          `${service} exited; ${optional ? "API and UI remain available; check forecast logs." : "check the service logs."}`,
        );
      resolve({
        exitCode: optional ? 0 : (code ?? 1),
        ...(error ? { reason: "PROCESS_START_FAILED" } : {}),
      });
    });
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  try {
    process.exitCode = (await startDevService(process.argv[2])).exitCode;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
