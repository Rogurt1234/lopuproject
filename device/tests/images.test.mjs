import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile, readdir } from "node:fs/promises";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
const fixture = JSON.parse(
  await readFile(
    new URL("../../backend/tests/mocks/data/v35-images.json", import.meta.url),
    "utf8",
  ),
);
async function harness(fetcher) {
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
    paired: true,
    generation: 1,
    ownerLeaseExpiresAt: new Date(Date.now() + 3600000).toISOString(),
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
    },
    async close() {
      await agent.close();
      await temp.cleanup();
    },
  };
}
test("proxies own image list and sign request online, with captured generation and no disk cache", async () => {
  const calls = [];
  const h = await harness(async (url, options) => {
    calls.push({ url: new URL(url), ...options });
    return Response.json(
      options.method === "POST"
        ? fixture.operations["POST /devices/:id/images/:imageId/url"].response
        : fixture.emptyDevicePage,
    );
  });
  try {
    assert.equal(
      (
        await fetch(h.base + "/api/v1/devices/screen/images", {
          headers: h.headers,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(h.base + "/api/v1/devices/screen/images/image/url", {
          method: "POST",
          headers: {
            ...h.headers,
            "Content-Type": "application/json",
            "X-Hommik-Generation": "1",
          },
          body: "{}",
        })
      ).status,
      200,
    );
    assert.equal(calls[0].headers.Authorization, "Bearer " + "b".repeat(64));
    assert.equal(calls[1].headers["X-Hommik-Generation"], "1");
    assert.equal(
      (
        await fetch(h.base + "/api/v1/devices/other/images", {
          headers: h.headers,
        })
      ).status,
      403,
    );
    assert.equal(
      (await fetch(h.base + "/api/v1/me/images", { headers: h.headers }))
        .status,
      403,
    );
    assert.equal(
      (
        await fetch(h.base + "/api/v1/devices/screen/images/image/url", {
          method: "POST",
          headers: { ...h.headers, "Content-Type": "application/json" },
          body: "{}",
        })
      ).status,
      400,
    );
    assert.equal(
      (await readdir(h.agent.backend.cache.dir).catch(() => [])).some((name) =>
        name.includes("image"),
      ),
      false,
    );
  } finally {
    await h.close();
  }
});
test("streams bounded actual image bytes without keeping private photos offline", async () => {
  const bytes = Buffer.from(fixture.binaries.webp.contentBase64, "base64");
  const h = await harness(
    async () =>
      new Response(bytes, { headers: { "Content-Type": "image/webp" } }),
  );
  try {
    const response = await fetch(
      h.base + "/api/v1/img?assetId=private&token=opaque&format=webp",
      { headers: h.headers },
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  } finally {
    await h.close();
  }
});
test("discards image bytes when the display generation changes while receiving the body", async () => {
  let release, started;
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  const h = await harness(
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            started();
            release = () => {
              controller.enqueue(
                Buffer.from(fixture.binaries.webp.contentBase64, "base64"),
              );
              controller.close();
            };
          },
        }),
        { headers: { "Content-Type": "image/webp" } },
      ),
  );
  try {
    const response = fetch(
      h.base + "/api/v1/img?assetId=private&token=opaque",
      { headers: h.headers },
    );
    await ready;
    await h.agent.state.update({ generation: 2 });
    release();
    const result = await response;
    assert.equal(result.status, 409);
    assert.equal((await result.json()).error.code, "OWNERSHIP_CHANGED");
  } finally {
    await h.close();
  }
});
test("rejects oversized or incorrect image responses", async () => {
  for (const headers of [
    { "Content-Type": "text/html" },
    { "Content-Type": "image/webp", "Content-Length": "2097153" },
  ]) {
    const h = await harness(async () => new Response("unsafe", { headers }));
    try {
      assert.equal(
        (
          await fetch(
            h.base + "/api/v1/img?url=https%3A%2F%2Fexample.com%2Fx",
            { headers: h.headers },
          )
        ).status,
        503,
      );
    } finally {
      await h.close();
    }
  }
});
