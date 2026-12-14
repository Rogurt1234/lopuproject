import { createServer } from "node:http";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { sendJson } from "../agent/http.mjs";

export async function simulateRemote(scenario, signal, log = console.log) {
  const states = ["current", "overlap", "expired", "household_only", "locked_24h"];
  if (!states.includes(scenario)) throw new Error("Unknown remote fixture");
  const fixture = JSON.parse(await readFile(new URL("../../backend/tests/mocks/data/v40-remote-display.json", import.meta.url), "utf8"));
  const old = "DAJF25m0NXylwS3H";
  const next = "jNDtmNTyMpVrGOgo";
  const rotateAt = new Date(Date.parse(fixture.qr.rotateAt) + 1800000).toISOString();
  const newer = { validFrom: fixture.qr.rotateAt, expiresAt: new Date(Date.parse(rotateAt) + 120000).toISOString(), rotateAt };
  const open = new Set(scenario === "overlap" ? [old, next] : scenario === "expired" ? [next] : [old]);
  const restricted = ["household_only", "locked_24h"].includes(scenario);
  const server = createServer((req, res) => {
    const origin = "http://127.0.0.1:" + server.address().port;
    const path = new URL(req.url, origin);
    if (req.method !== "GET" || req.headers.host !== new URL(origin).host ||
        req.headers.origin || req.headers["sec-fetch-site"] === "cross-site")
      return sendJson(res, 403, { error: { code: "LOCAL_FORBIDDEN", message: "Use the simulator on loopback." } });
    if (path.pathname === "/api/v1/devices/" + fixture.deviceId + "/remote-qr") {
      const current = scenario === "overlap" || scenario === "expired";
      const future = current || path.searchParams.get("next") === "1";
      return sendJson(res, 200, { ...(future ? newer : fixture.qr), url: origin + "/r/" + (future ? next : old) });
    }
    if (/^\/(?:api\/v1\/)?r\//.test(path.pathname)) {
      const token = path.pathname.split("/").at(-1);
      if (!open.has(token))
        return sendJson(res, 401, { error: { code: "REMOTE_SESSION_REQUIRED", message: "Scan the current QR." } });
      if (restricted)
        return sendJson(res, 403, { error: { code: "REMOTE_LOCKED", message: "This display is restricted to its signed-in household." } });
      res.setHeader("Set-Cookie", "hommik_remote=simulation; Path=/api/v1/remote/demo-display; HttpOnly; SameSite=Lax");
      return sendJson(res, 200, fixture.opened);
    }
    if (path.pathname === "/api/v1/remote/" + fixture.deviceId &&
        req.headers.cookie === "hommik_remote=simulation" && !restricted)
      return sendJson(res, 200, { ...fixture.opened, name: "Kodu", profile: fixture.profile, nowShowing: fixture.nowShowing, attention: fixture.attention });
    return sendJson(res, 404, { error: { code: "NOT_FOUND", message: "Route not found." } });
  });
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;
    log("Remote QR fixture " + origin + "/api/v1/devices/demo-display/remote-qr");
    if (scenario === "overlap" || scenario === "expired") log("Previous QR " + origin + "/r/" + old);
    if (!signal.aborted) await once(signal, "abort");
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
