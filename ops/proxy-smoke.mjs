import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { createServer } from "../frontend/node_modules/vite/dist/node/index.js";
test("Vite returns JSON 502 when its backend destination is offline", async () => {
  const previous = process.env.VITE_API_PROXY_TARGET;
  process.env.VITE_API_PROXY_TARGET = "http://127.0.0.1:1";
  const frontend = path.resolve(import.meta.dirname, "../frontend");
  const server = await createServer({
    root: frontend,
    configFile: path.join(frontend, "vite.config.ts"),
    logLevel: "silent",
    appType: "custom",
    server: { host: "127.0.0.1", port: 0, strictPort: false },
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    if (!address || typeof address === "string")
      throw new Error("Proxy test listener missing");
    for (const route of ["/api/v1/news", "/health"]) {
      const response = await fetch(`http://127.0.0.1:${address.port}${route}`, {
        signal: AbortSignal.timeout(3000),
      });
      assert.equal(response.status, 502);
      assert.match(response.headers.get("content-type"), /application\/json/);
      assert.deepEqual(await response.json(), {
        error: {
          code: "BACKEND_UNREACHABLE",
          message: "Backend ei vasta – käivita npm run dev:all",
        },
      });
    }
  } finally {
    await server.close();
    if (previous === undefined) delete process.env.VITE_API_PROXY_TARGET;
    else process.env.VITE_API_PROXY_TARGET = previous;
  }
});
