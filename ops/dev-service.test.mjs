import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { startDevService } from "./dev-service.mjs";

const output = { log() {}, warn() {} };
test("an absent frontend is explicitly optional for a backend-only checkout", async () => {
  const root = path.resolve(
    import.meta.dirname,
    "../backend/.verification-tools/frontend-not-checked-out",
  );
  const result = await startDevService("frontend", {
    root,
    output,
    environment: {},
  });
  assert.deepEqual(result, { exitCode: 0, reason: "FRONTEND_NOT_CHECKED_OUT" });
});

test("the launcher only reuses a real backend", async () => {
  await server(
    { mode: "mock", database: "ok", upstreams: [] },
    async (port) => {
      await assert.rejects(
        startDevService("backend", {
          environment: { PORT: String(port) },
          output,
        }),
        /incompatible service/,
      );
    },
  );
  await server({ mode: "real", database: "ok", upstreams: [] }, async (port) => {
    const result = await startDevService("backend", { environment: { PORT: String(port) }, output });
    assert.equal(result.reused, true);
  });
});
async function server(body, work, delayMs = 0) {
  const http = createServer((_req, res) => {
    setTimeout(() => res.end(JSON.stringify(body)), delayMs).unref();
  });
  await new Promise((resolve) => http.listen(0, "127.0.0.1", resolve));
  try {
    await work(http.address().port);
  } finally {
    http.closeAllConnections();
    await new Promise((resolve) => http.close(resolve));
  }
}
test("malformed optional forecast configuration does not fail the launcher", async () => {
  const r = await startDevService("forecast", {
    environment: {
      FORECAST_ENABLED: "true",
      FORECAST_SERVICE_URL: "not-a-url",
    },
    output,
  });
  assert.equal(r.exitCode, 0);
  assert.equal(r.reason, "FORECAST_CONFIGURATION_INVALID");
});
test("disabled forecast ignores its otherwise invalid URL", async () => {
  const r = await startDevService("forecast", {
    environment: {
      FORECAST_ENABLED: "false",
      FORECAST_SERVICE_URL: "not-a-url",
    },
    output,
  });
  assert.equal(r.reason, "FORECAST_DISABLED");
});
test("unknown services fail before probing another service", async () => {
  await assert.rejects(
    startDevService("typo", { output }),
    /Unknown development service/,
  );
});
test("only reuses a compatible backend", async () => {
  await server(
    { mode: "real", database: "error", upstreams: [] },
    async (port) => {
      const r = await startDevService("backend", {
        environment: { PORT: String(port) },
        output,
      });
      assert.equal(r.reused, true);
    },
  );
  await server({ status: "ok" }, async (port) => {
    await assert.rejects(
      startDevService("backend", {
        environment: { PORT: String(port) },
        output,
      }),
      /incompatible service/,
    );
  });
});
test("reuses a backend while its bounded dependency checks are slow", async () => {
  await server(
    { mode: "real", database: "error", upstreams: [] },
    async (port) => {
      const r = await startDevService("backend", {
        environment: { PORT: String(port) },
        output,
      });
      assert.equal(r.reused, true);
    },
    1700,
  );
});
test("an occupied optional forecast port does not fail other services", async () => {
  await server({ status: "ok" }, async (port) => {
    const r = await startDevService("forecast", {
      environment: {
        FORECAST_ENABLED: "true",
        FORECAST_SERVICE_URL: `http://127.0.0.1:${port}`,
      },
      output,
    });
    assert.equal(r.exitCode, 0);
    assert.equal(r.reason, "FORECAST_PORT_OCCUPIED");
  });
});
test(
  "missing forecast environment and a crashing predictor stay optional",
  { timeout: 60000 },
  async (t) => {
    const root = path.resolve(import.meta.dirname, "..");
    const directory = await mkdtemp(path.join(root, "backend/.test-launcher-"));
    try {
      const environment = {
        FORECAST_ENABLED: "true",
        FORECAST_SERVICE_URL: "http://127.0.0.1:1",
      };
      let r = await startDevService("forecast", {
        root: directory,
        environment,
        output,
      });
      assert.equal(r.exitCode, 0);
      assert.equal(r.reason, "FORECAST_ENVIRONMENT_MISSING");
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
          spawnSync(candidate, ["--version"], {
            windowsHide: true,
            timeout: 10000,
          }).status === 0,
      );
      if (!python)
        return t.skip(
          "Python is required to exercise an actual predictor crash.",
        );
      await mkdir(path.join(directory, "forecast"), { recursive: true });
      const created = spawnSync(
        python,
        ["-m", "venv", "--without-pip", path.join(directory, "forecast/.venv")],
        { encoding: "utf8", windowsHide: true, timeout: 20000 },
      );
      assert.equal(created.status, 0, created.stderr);
      r = await startDevService("forecast", {
        root: directory,
        environment,
        output,
      });
      assert.equal(r.exitCode, 0);
    } finally {
      assert.ok(
        directory.startsWith(path.join(root, "backend/.test-launcher-")),
      );
      await rm(directory, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 100,
      });
    }
  },
);
