import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { Provisioning } from "../agent/provisioning.mjs";
import { sendJson } from "../agent/http.mjs";

export async function simulateSetup(scenario, signal, log = console.log) {
  const fixtures = JSON.parse(await readFile(new URL("./setup.json", import.meta.url), "utf8"));
  if (!Object.hasOwn(fixtures, scenario)) throw new Error("Unknown Pi setup scenario");
  const fixture = fixtures[scenario];
  const agent = new Provisioning({ hotspotAddress: "127.0.0.1", hotspotPort: 0 }, {
    async scan() {
      return { available: true, networks: [
        { ssid: "Home Wi-Fi", signal: 92, security: "WPA2" },
        { ssid: "Office", signal: 81, security: "WPA2 802.1X" },
      ] };
    },
    async connect(_ssid, password) {
      if (password !== "hommik-demo") throw Object.assign(new Error(), { code: "WRONG_PASSWORD" });
    },
  }, {
    paired: fixture.paired,
    runner: async () => JSON.stringify({ ssid: "Hommik-7A42" }),
  });
  const local = createServer((req, res) => {
    if (!["127.0.0.1:" + local.address().port, "localhost:" + local.address().port].includes(req.headers.host) ||
        req.headers.origin || req.headers["sec-fetch-site"] === "cross-site")
      return sendJson(res, 403, { error: { code: "LOCAL_FORBIDDEN", message: "Use the simulator on loopback." } });
    if (req.method === "GET" && req.url === "/local/setup/state")
      return sendJson(res, 200, agent.snapshot);
    if (req.method === "GET" && req.url === "/local/setup/events") return agent.events(res);
    return sendJson(res, 404, { error: { code: "NOT_FOUND", message: "Route not found." } });
  });
  try {
    if (fixture.hotspot) {
      await agent.start();
      agent.publish({ state: fixture.state, error: fixture.error });
      log("Local captive portal " + agent.snapshot.hotspot.portalUrl);
    } else if (fixture.network !== "none") {
      await agent.observeLink(fixture.network, fixture.paired);
      agent.publish({ claimLink: fixture.claimLink });
      if (fixture.draftPreview) agent.setDraftPreview(fixture.draftPreview);
    }
    local.listen(0, "127.0.0.1");
    await once(local, "listening");
    log("Local Pi setup state http://127.0.0.1:" + local.address().port + "/local/setup/state");
    if (!signal.aborted) await once(signal, "abort");
  } finally {
    await agent.close();
    local.close();
    local.closeAllConnections();
  }
}
