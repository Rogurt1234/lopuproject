import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
async function harness(fetcher, paired = true) {
  const temp = await temporary(),
    options = config(temp.dir),
    agent = await createAgent(options, {
      background: false,
      fetcher,
      runner: async () => {
        throw new Error("No hardware commands");
      },
    });
  await agent.state.update({
    deviceId: "screen",
    deviceToken: "b".repeat(64),
    paired,
    generation: paired ? 1 : 0,
    ownerLeaseExpiresAt: paired
      ? new Date(Date.now() + 3600000).toISOString()
      : null,
  });
  agent.server.listen(0, "127.0.0.1");
  await once(agent.server, "listening");
  options.port = agent.server.address().port;
  return {
    agent,
    base: "http://127.0.0.1:" + options.port,
    headers: {
      Host: "localhost:" + options.port,
      Origin: "http://localhost:" + options.port,
      Authorization: "Bearer " + options.localToken,
      "Content-Type": "application/json",
    },
    async close() {
      await agent.close();
      await temp.cleanup();
    },
  };
}
test("proxies only current-display client errors, with captured generation and no offline cache", async () => {
  const calls = [];
  const h = await harness(async (url, options) => {
    calls.push({ url: new URL(url), ...options });
    return Response.json({ accepted: true }, { status: 202 });
  });
  const send = (body, header = {}) =>
    fetch(h.base + "/api/v1/client-errors", {
      method: "POST",
      headers: { ...h.headers, ...header },
      body: JSON.stringify(body),
    });
  try {
    assert.equal(
      (await send({ route: "/ekraan", version: "dev" })).status,
      400,
    );
    assert.equal(
      (
        await send(
          { route: "/ekraan", version: "dev" },
          { "X-Hommik-Generation": "2" },
        )
      ).status,
      409,
    );
    assert.equal(
      (
        await send(
          { route: "/ekraan", version: "dev", deviceId: "other" },
          { "X-Hommik-Generation": "1" },
        )
      ).status,
      403,
    );
    assert.equal(calls.length, 0);
    assert.equal(
      (
        await send(
          { route: "/ekraan", version: "dev", deviceId: "screen" },
          { "X-Hommik-Generation": "1" },
        )
      ).status,
      202,
    );
    assert.equal(calls[0].headers["X-Hommik-Generation"], "1");
    assert.equal(calls[0].headers.Authorization, "Bearer " + "b".repeat(64));
    assert.equal(
      (await readdir(h.agent.backend.cache.dir).catch(() => [])).length,
      0,
    );
  } finally {
    await h.close();
  }
});
test("permits authenticated unpaired generation0 reports and discards late generation changes", async () => {
  let release, started;
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  const h = await harness(async (_url, options) => {
    assert.equal(options.headers["X-Hommik-Generation"], "0");
    started();
    await new Promise((resolve) => {
      release = resolve;
    });
    return Response.json({ accepted: true }, { status: 202 });
  }, false);
  try {
    const pending = fetch(h.base + "/api/v1/client-errors", {
      method: "POST",
      headers: { ...h.headers, "X-Hommik-Generation": "0" },
      body: JSON.stringify({ route: "/seo", version: "dev" }),
    });
    await ready;
    await h.agent.state.update({ generation: 1, paired: true });
    release();
    const response = await pending;
    assert.equal(response.status, 409);
    assert.equal((await response.json()).error.code, "OWNERSHIP_CHANGED");
  } finally {
    await h.close();
  }
});
