import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { once } from "node:events";
import { StateStore, writeJson } from "../agent/storage.mjs";
import { ReleaseNotes } from "../agent/release-notes.mjs";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
const release = {
  id: "notes-example",
  version: "7.0.0",
  channel: "stable",
  title: { et: "Uus", en: "New", ru: "Новое" },
  notes: { et: ["Muudatus"], en: ["Change"], ru: ["Изменение"] },
  publishedAt: "2026-12-03T08:00:00Z",
};
async function prepare(temp, previous = "6.9.9") {
  const c = config(temp.dir),
    state = await StateStore.open(path.join(temp.dir, "state.json"));
  await state.update({
    deviceId: "display",
    generation: 1,
    paired: true,
    notesAgentVersion: previous,
  });
  return { c, state };
}
const guard = (temp, status = "healthy") =>
  writeJson(path.join(temp.dir, "update-status.json"), {
    version: "7.0.0",
    pendingVersion: null,
    status,
  });
test("a fresh install establishes a baseline without offering notes or fetching", async () => {
  const temp = await temporary();
  try {
    const { c, state } = await prepare(temp, undefined);
    await state.update({ notesAgentVersion: null });
    await guard(temp);
    const notes = new ReleaseNotes(c, state, {
      json: async () => {
        throw new Error("No request expected");
      },
    });
    await notes.initialize();
    assert.deepEqual((await notes.read()).releases, []);
    assert.equal(state.value.notesAgentVersion, "7.0.0");
    assert.notEqual(state.value.notesPendingVersion, "7.0.0");
  } finally {
    await temp.cleanup();
  }
});
test("only a guard-confirmed changed runtime offers notes, and acknowledgement survives restart", async () => {
  const temp = await temporary();
  try {
    const { c, state } = await prepare(temp),
      calls = [],
      notes = new ReleaseNotes(c, state, {
        json: async (route, options) => {
          calls.push({ route, options });
          return options?.method === "POST"
            ? undefined
            : { available: true, generation: 1, releases: [release] };
        },
      });
    await notes.initialize();
    assert.equal((await notes.read()).reason, "UPDATE_NOT_CONFIRMED");
    await guard(temp, "testing");
    assert.equal((await notes.read()).reason, "UPDATE_NOT_CONFIRMED");
    await guard(temp, "rolled-back");
    assert.equal((await notes.read()).reason, "UPDATE_NOT_CONFIRMED");
    assert.equal(calls.length, 0);
    await guard(temp);
    assert.equal((await notes.read()).releases[0].id, release.id);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options, undefined);
    await assert.rejects(
      () => notes.acknowledge(release.id, 2),
      (error) => error.code === "OWNERSHIP_CHANGED",
    );
    await notes.acknowledge(release.id, 1);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].options.method, "POST");
    assert.deepEqual(calls[1].options.body, {
      version: "7.0.0",
      channel: "stable",
    });
    const reopened = await StateStore.open(path.join(temp.dir, "state.json")),
      again = new ReleaseNotes(c, reopened, {
        json: async () => {
          throw new Error("No re-offer expected");
        },
      });
    await again.initialize();
    assert.deepEqual((await again.read()).releases, []);
  } finally {
    await temp.cleanup();
  }
});
test("awaiting-supervisor migration works, delayed publication stays eligible and offline acknowledgement never succeeds", async () => {
  const temp = await temporary();
  try {
    const { c, state } = await prepare(temp);
    await state.update({
      notesAgentVersion: null,
      update: { status: "awaiting-supervisor", release: { version: "7.0.0" } },
    });
    let mode = "empty";
    const notes = new ReleaseNotes(c, state, {
      json: async (_route, options) => {
        if (mode === "offline")
          throw Object.assign(new Error("Offline"), { status: 503 });
        if (options?.method === "POST") return;
        return {
          available: true,
          generation: 1,
          releases: mode === "empty" ? [] : [release],
        };
      },
    });
    await notes.initialize();
    await guard(temp);
    assert.deepEqual((await notes.read()).releases, []);
    assert.equal(state.value.notesPendingVersion, "7.0.0");
    mode = "ready";
    assert.equal((await notes.read()).releases.length, 1);
    mode = "offline";
    await assert.rejects(() => notes.acknowledge(release.id, 1));
    assert.equal(state.value.notesPendingVersion, "7.0.0");
    assert.deepEqual((await notes.read()).releases, []);
    assert.equal((await notes.read()).reason, "OFFLINE");
  } finally {
    await temp.cleanup();
  }
});
test("a transfer while acknowledgement is in flight cannot clear the new owner pending state", async () => {
  const temp = await temporary();
  try {
    const { c, state } = await prepare(temp);
    let releaseAck, startedAck;
    const started = new Promise((resolve) => {
        startedAck = resolve;
      }),
      notes = new ReleaseNotes(c, state, {
        json: async (_route, options) => {
          if (!options)
            return { available: true, generation: 1, releases: [release] };
          startedAck();
          await new Promise((resolve) => {
            releaseAck = resolve;
          });
        },
      });
    await notes.initialize();
    await guard(temp);
    await notes.read();
    const pending = notes.acknowledge(release.id, 1),
      outcome = pending.then(
        () => null,
        (error) => error,
      );
    await started;
    await state.update({
      generation: 2,
      notesPendingVersion: "new-owner-pending",
    });
    releaseAck();
    assert.equal((await outcome).code, "OWNERSHIP_CHANGED");
    assert.equal(state.value.notesPendingVersion, "new-owner-pending");
  } finally {
    await temp.cleanup();
  }
});
test("local routes require authentication, an offered note, empty body and a captured generation", async () => {
  const temp = await temporary();
  let agent;
  try {
    const c = config(temp.dir),
      calls = [];
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      generation: 3,
      paired: true,
      notesAgentVersion: "6.9.9",
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    await guard(temp);
    agent = await createAgent(c, {
      background: false,
      runner: async () => {
        throw new Error("No hardware command authorized");
      },
      fetcher: async (url, options) => {
        calls.push({ url: String(url), options });
        if (options.method === "POST")
          return new Response(null, { status: 204 });
        return new Response(
          JSON.stringify({
            version: "7.0.0",
            channel: "stable",
            available: true,
            reason: null,
            generation: 3,
            releases: [release],
            updatedAt: new Date().toISOString(),
            stale: false,
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    });
    agent.server.listen(0, "127.0.0.1");
    await once(agent.server, "listening");
    c.port = agent.server.address().port;
    const base = "http://127.0.0.1:" + c.port,
      headers = {
        Authorization: "Bearer " + c.localToken,
        Origin: base,
        "Content-Type": "application/json",
      },
      read = base + "/local/release-notes",
      seen = read + "/" + release.id + "/seen";
    assert.equal((await fetch(read)).status, 401);
    const response = await fetch(read, { headers });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).releases.length, 1);
    assert.equal(
      (await fetch(seen, { method: "POST", headers, body: "{}" })).status,
      400,
    );
    assert.equal(
      (
        await fetch(seen, {
          method: "POST",
          headers: { ...headers, "X-Hommik-Generation": "2" },
          body: "{}",
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await fetch(seen, {
          method: "POST",
          headers: { ...headers, "X-Hommik-Generation": "3" },
          body: '{"arbitrary":true}',
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await fetch(seen, {
          method: "POST",
          headers: { ...headers, "X-Hommik-Generation": "3" },
          body: "{}",
        })
      ).status,
      204,
    );
    assert.equal(calls.length, 2);
    assert.equal(calls[1].options.headers["X-Hommik-Generation"], "3");
    assert.equal(
      (await (await fetch(read, { headers })).json()).releases.length,
      0,
    );
  } finally {
    await agent?.close();
    await temp.cleanup();
  }
});
test("a migrated awaiting-supervisor target cannot requeue acknowledged notes on reboot", async () => {
  const temp = await temporary();
  try {
    const { c, state } = await prepare(temp);
    await state.update({
      notesAgentVersion: null,
      update: { status: "awaiting-supervisor", release: { version: "7.0.0" } },
    });
    await guard(temp);
    const notes = new ReleaseNotes(c, state, {
      json: async (_route, options) =>
        options
          ? undefined
          : { available: true, generation: 1, releases: [release] },
    });
    await notes.initialize();
    await notes.read();
    await notes.acknowledge(release.id, 1);
    const reopened = await StateStore.open(path.join(temp.dir, "state.json")),
      again = new ReleaseNotes(c, reopened, {
        json: async () => {
          throw new Error("Already acknowledged");
        },
      });
    await again.initialize();
    assert.deepEqual((await again.read()).releases, []);
    assert.equal(reopened.value.notesPendingVersion, null);
  } finally {
    await temp.cleanup();
  }
});
