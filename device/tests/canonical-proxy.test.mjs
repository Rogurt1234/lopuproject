import nodeTest from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile, readdir } from "node:fs/promises";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";

const fixtures = JSON.parse(
  await readFile(
    new URL("../../backend/tests/mocks/data/v27-proxy.json", import.meta.url),
    "utf8",
  ),
);
const examples = JSON.parse(
  await readFile(
    new URL("../../backend/tests/mocks/examples.json", import.meta.url),
    "utf8",
  ),
);
const canonicalExamples = JSON.parse(
  await readFile(
    new URL("../../backend/tests/mocks/data/v27.json", import.meta.url),
    "utf8",
  ),
);
const test = (name, run) => nodeTest(name, { timeout: 15000 }, run);
const media = "application/vnd.hommik.v2+json";
const response = (fixture) =>
  new Response(JSON.stringify(fixture.body), {
    status: fixture.status,
    headers: fixture.headers,
  });
async function harness(fetcher, clock = Date.now) {
  const temp = await temporary(),
    options = config(temp.dir);
  const agent = await createAgent(options, {
    background: false,
    fetcher,
    clock,
    runner: async () => {
      throw new Error("No hardware commands");
    },
  });
  await agent.state.update({
    deviceId: "screen",
    deviceToken: "b".repeat(64),
    paired: true,
    generation: 1,
    ownerLeaseExpiresAt: new Date(clock() + 3600000).toISOString(),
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
for (const name of ["native", "canonical"])
  test(
    "proxies the " + name + " capability fixture without storing it",
    async () => {
      const calls = [],
        fixture = fixtures[name];
      const h = await harness(async (url, options) => {
        calls.push({ url: String(url), options });
        return response(fixture);
      });
      try {
        const path = "/api/v1/capabilities?region=EE&pageSize=200";
        const result = await fetch(h.base + path, {
          headers: {
            ...h.headers,
            Accept: fixture.headers["Content-Type"],
            "Accept-Language": "et",
          },
        });
        assert.equal(result.status, 200);
        assert.deepEqual(await result.json(), fixture.body);
        assert.equal(
          result.headers.get("content-type"),
          fixture.headers["Content-Type"],
        );
        assert.equal(result.headers.get("cache-control"), "private, no-store");
        assert.equal(calls.length, 1);
        assert.equal(
          calls[0].options.headers.Accept,
          fixture.headers["Content-Type"],
        );
        assert.equal(calls[0].options.headers["Accept-Language"], "et");
        assert.equal(
          calls[0].options.headers.Authorization,
          "Bearer " + "b".repeat(64),
        );
        assert.equal(new URL(calls[0].url).searchParams.get("pageSize"), "200");
        assert.equal(await h.agent.backend.cache.get(path), null);
      } finally {
        await h.close();
      }
    },
  );
test("supports an unpaired device and rejects foreign scope before an upstream call", async () => {
  let calls = 0;
  const h = await harness(async () => {
    calls++;
    return response(fixtures.unpaired);
  });
  try {
    await h.agent.state.update({
      paired: false,
      generation: 0,
      ownerLeaseExpiresAt: null,
    });
    const result = await fetch(h.base + "/api/v1/capabilities", {
      headers: h.headers,
    });
    assert.equal(result.status, 200);
    assert.equal((await result.json()).context.paired, false);
    for (const suffix of [
      "?deviceId=foreign",
      "?deviceId=screen&deviceId=foreign",
    ])
      assert.equal(
        (
          await fetch(h.base + "/api/v1/capabilities" + suffix, {
            headers: h.headers,
          })
        ).status,
        403,
      );
    assert.equal(
      (
        await fetch(h.base + "/api/v1/capabilities", {
          method: "POST",
          headers: h.headers,
        })
      ).status,
      403,
    );
    assert.equal(calls, 1);
  } finally {
    await h.close();
  }
});
test("forwards a Money feedback body and its required generation without retrying the mutation", async () => {
  const calls = [];
  const h = await harness(async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(
      JSON.stringify({
        error: { code: "NOT_CONFIGURED", message: "Not configured." },
      }),
      { status: 503, headers: { "Content-Type": media } },
    );
  });
  try {
    const result = await fetch(h.base + "/api/v1/devices/screen/feedback", {
      method: "POST",
      headers: { ...h.headers, ...fixtures.feedback.headers },
      body: JSON.stringify(fixtures.feedback.request),
    });
    assert.equal(result.status, 503);
    assert.equal((await result.json()).error.code, "NOT_CONFIGURED");
    assert.equal(result.headers.get("content-type"), media);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.headers["Content-Type"], media);
    assert.equal(calls[0].options.headers["X-Hommik-Generation"], "1");
    assert.deepEqual(
      JSON.parse(calls[0].options.body),
      fixtures.feedback.request,
    );
  } finally {
    await h.close();
  }
});
test("does not substitute a legacy cached weather DTO when a canonical request is offline", async () => {
  const weather = examples.responses["GET /weather"],
    at = Date.parse(weather.updatedAt) + 60000;
  const h = await harness(
    async () => {
      throw new Error("offline");
    },
    () => at,
  );
  try {
    await h.agent.backend.cache.put(
      "/api/v1/weather",
      weather,
      {},
      weather.updatedAt,
    );
    const canonical = await fetch(h.base + "/api/v1/weather", {
      headers: { ...h.headers, Accept: media },
    });
    assert.equal(canonical.status, 503);
    assert.deepEqual(await canonical.json(), fixtures.errors.offline.body);
    const native = await fetch(h.base + "/api/v1/weather", {
      headers: h.headers,
    });
    assert.equal(native.status, 200);
    assert.equal(native.headers.get("x-hommik-offline"), "true");
    assert.equal((await native.json()).city.id, weather.city.id);
  } finally {
    await h.close();
  }
});
test("preserves an upstream rate-limit response and Retry-After", async () => {
  const h = await harness(async () => response(fixtures.errors.limited));
  try {
    const result = await fetch(h.base + "/api/v1/weather", {
      headers: { ...h.headers, Accept: media },
    });
    assert.equal(result.status, 429);
    assert.equal(result.headers.get("retry-after"), "12");
    assert.deepEqual(await result.json(), fixtures.errors.limited.body);
  } finally {
    await h.close();
  }
});
test("discards a late response without clearing a replacement owner's state or cache", async () => {
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  let started;
  const began = new Promise((resolve) => {
    started = resolve;
  });
  const h = await harness(async () => {
    started();
    await pending;
    return response(fixtures.canonical);
  });
  try {
    const result = fetch(h.base + "/api/v1/capabilities", {
      headers: { ...h.headers, Accept: media },
    });
    let timer;
    try {
      await Promise.race([
        began,
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("The upstream request did not start")),
            2000,
          );
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    await h.agent.state.update({
      generation: 2,
      paired: true,
      deviceToken: "c".repeat(64),
    });
    await h.agent.backend.cache.put(
      "/api/v1/weather",
      { replacement: true },
      {},
      new Date().toISOString(),
    );
    release();
    const received = await result;
    assert.equal(received.status, 409);
    assert.deepEqual(await received.json(), fixtures.errors.ownership.body);
    assert.equal(h.agent.state.value.generation, 2);
    assert.equal(h.agent.state.value.paired, true);
    assert.equal(
      (await h.agent.backend.cache.get("/api/v1/weather")).body.replacement,
      true,
    );
  } finally {
    release();
    await h.close();
  }
});
test("rejects an upstream generation change and clears the previous owner's snapshots", async () => {
  const h = await harness(async () =>
    response({
      ...fixtures.native,
      headers: { ...fixtures.native.headers, "X-Hommik-Generation": "2" },
    }),
  );
  try {
    await h.agent.backend.cache.put(
      "/api/v1/weather",
      { oldOwner: true },
      {},
      new Date().toISOString(),
    );
    const result = await fetch(h.base + "/api/v1/capabilities", {
      headers: h.headers,
    });
    assert.equal(result.status, 409);
    assert.deepEqual(await result.json(), fixtures.errors.ownership.body);
    assert.equal(h.agent.state.value.paired, false);
    assert.deepEqual(await readdir(h.agent.backend.cache.dir), []);
  } finally {
    await h.close();
  }
});
test("keeps valid native snapshots when a capability response is malformed", async () => {
  const h = await harness(async () =>
    response({
      ...fixtures.native,
      headers: { "Content-Type": "application/json" },
    }),
  );
  try {
    await h.agent.backend.cache.put(
      "/api/v1/weather",
      { stillValid: true },
      {},
      new Date().toISOString(),
    );
    const result = await fetch(h.base + "/api/v1/capabilities", {
      headers: h.headers,
    });
    assert.equal(result.status, 503);
    assert.equal(h.agent.state.value.paired, true);
    assert.equal(
      (await h.agent.backend.cache.get("/api/v1/weather")).body.stillValid,
      true,
    );
  } finally {
    await h.close();
  }
});
test("forwards a canonical feed without applying native feed-cache parsing", async () => {
  const feed = structuredClone(
    canonicalExamples.responses["GET /devices/:id/feed"],
  );
  feed.data.deviceId = "screen";
  feed.data.generation = 1;
  const h = await harness(async () =>
    Response.json(feed, { headers: { "Content-Type": media } }),
  );
  try {
    const result = await fetch(h.base + "/api/v1/devices/screen/feed", {
      headers: { ...h.headers, Accept: media },
    });
    assert.equal(result.status, 200);
    assert.equal((await result.json()).data.generation, 1);
    assert.equal(
      await h.agent.backend.cache.get("/api/v1/devices/screen/feed"),
      null,
    );
  } finally {
    await h.close();
  }
});
test("keeps pairing when the cloud rejects an organization selection", async () => {
  const body = {
    error: {
      code: "FLAG_CONTEXT_FORBIDDEN",
      message: "Organisation context requires a verified subject.",
    },
  };
  const h = await harness(async () => Response.json(body, { status: 403 }));
  try {
    const result = await fetch(
      h.base + "/api/v1/capabilities?orgId=unverified",
      { headers: h.headers },
    );
    assert.equal(result.status, 403);
    assert.deepEqual(await result.json(), body);
    assert.equal(h.agent.state.value.paired, true);
    assert.equal(h.agent.state.value.generation, 1);
  } finally {
    await h.close();
  }
});
test("rejects a canonical device feed from a later ownership generation", async () => {
  const feed = structuredClone(
    canonicalExamples.responses["GET /devices/:id/feed"],
  );
  feed.data.deviceId = "screen";
  feed.data.generation = 2;
  const h = await harness(async () =>
    Response.json(feed, { headers: { "Content-Type": media } }),
  );
  try {
    const result = await fetch(h.base + "/api/v1/devices/screen/feed", {
      headers: { ...h.headers, Accept: media },
    });
    assert.equal(result.status, 409);
    assert.deepEqual(await result.json(), fixtures.errors.ownership.body);
    assert.equal(h.agent.state.value.paired, false);
  } finally {
    await h.close();
  }
});
