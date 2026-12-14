import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { createServer } from "node:http";
import { run } from "./commands.mjs";
import { sendJson } from "./http.mjs";
import { servePortal } from "./portal.mjs";
import { wifiSecurity } from "./wifi.mjs";

const idleMs = 20 * 60 * 1000;
const hotspotCommand = "/usr/local/libexec/hommik-hotspot";
const setupErrors = new Set([
  "WRONG_PASSWORD", "NO_DHCP", "NO_INTERNET",
  "UNSUPPORTED_SECURITY", "CONNECTION_FAILED",
]);

export function shouldProvision({ offlineSince, now, paired }) {
  return offlineSince !== null && (!paired || now - offlineSince >= 120000);
}

export class Provisioning extends EventEmitter {
  constructor(config, wifi, { runner = run, clock = Date.now, paired = false } = {}) {
    super();
    Object.assign(this, { config, wifi, run: runner, clock });
    this.server = null;
    this.work = null;
    this.scanTask = null;
    this.networks = [];
    this.scannedAt = null;
    this.scanAgainAt = 0;
    this.offlineSince = null;
    this.idled = false;
    this.forced = false;
    this.closed = false;
    this.connecting = false;
    this.retryAt = 0;
    this.credentials = null;
    this.attempts = new Map();
    this.snapshot = {
      state: "first_boot",
      paired,
      network: "none",
      hotspot: null,
      claimLink: null,
      error: null,
      updatedAt: new Date(clock()).toISOString(),
    };
  }

  publish(patch) {
    if (Object.entries(patch).every(([key, value]) => value === this.snapshot[key])) return;
    this.snapshot = { ...this.snapshot, ...patch, updatedAt: new Date(this.clock()).toISOString() };
    this.emit("setup", this.snapshot);
  }

  events(res) {
    if (this.listenerCount("setup") >= 8)
      return sendJson(res, 429, { error: { code: "RATE_LIMITED", message: "Too many setup streams." } });
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    const write = (value) => {
      if (!res.write(value)) res.end();
    };
    const push = (snapshot) => write(`event: setup.state\ndata: ${JSON.stringify(snapshot)}\n\n`);
    const heartbeat = setInterval(() => write(": heartbeat\n\n"), 25000);
    this.on("setup", push);
    res.once("close", () => {
      clearInterval(heartbeat);
      this.off("setup", push);
    });
    push(this.snapshot);
  }

  setPaired(paired) {
    const { state, network } = this.snapshot;
    this.publish({
      paired,
      state: network === "none" ? state : paired ? "claimed" : "online_unclaimed",
      ...(paired ? { claimLink: null, draftPreview: undefined } : {}),
    });
  }

  setDraftPreview(draftPreview) {
    if (!this.snapshot.paired && this.snapshot.state === "online_unclaimed")
      this.publish({ draftPreview });
  }

  online(network) {
    this.offlineSince = null;
    this.idled = false;
    this.forced = false;
    this.credentials = null;
    this.publish({
      state: this.snapshot.paired ? "claimed" : "online_unclaimed",
      network,
      hotspot: null,
      error: null,
    });
  }

  async observeLink(network, paired) {
    this.setPaired(paired);
    if (this.closed || this.connecting) return false;
    if (network !== "none" && !this.forced) {
      if (this.server) await this.stopPortal();
      this.online(network);
      return true;
    }
    this.offlineSince ??= this.clock();
    this.setDraftPreview(undefined);
    if (this.server && this.clock() >= this.deadline) {
      this.idled = true;
      this.forced = false;
      this.credentials = null;
      this.publish({ hotspot: null });
      await this.stopPortal();
    }
    if (!this.idled && shouldProvision({ offlineSince: this.offlineSince, now: this.clock(), paired }))
      await this.start();
    return false;
  }

  async force() {
    this.idled = false;
    this.forced = true;
    this.retryAt = 0;
    this.offlineSince = this.clock() - 120000;
    await this.start();
    if (!this.server) this.forced = false;
  }

  networkList() {
    return {
      networks: this.networks,
      scannedAt: this.scannedAt,
      refreshing: this.scanTask !== null,
      error: this.snapshot.error,
    };
  }

  rescan() {
    if (this.scanTask || this.connecting || this.clock() < this.scanAgainAt) return;
    this.scanTask = this.scan().finally(() => { this.scanTask = null; });
  }

  async scan() {
    this.scanAgainAt = this.clock() + 15000;
    const scan = await this.wifi.scan().catch(() => null);
    if (!scan?.available) return;
    const matches = new Map();
    for (const { ssid, signal, security } of scan.networks) {
      if (!ssid || ssid === this.credentials?.ssid || /[\r\n\0]/.test(ssid)) continue;
      if ((matches.get(ssid)?.signal ?? -1) >= signal) continue;
      matches.set(ssid, {
        ssid, signal: Math.max(0, Math.min(100, Math.round(signal))), security: wifiSecurity(security),
      });
    }
    this.networks = [...matches.values()].sort((a, b) => b.signal - a.signal).slice(0, 100);
    this.scannedAt = new Date(this.clock()).toISOString();
  }

  touch() {
    if (!this.credentials || this.clock() + idleMs - this.deadline < 1000) return;
    this.deadline = this.clock() + idleMs;
    const { ssid, password } = this.credentials;
    this.publish({
      hotspot: {
        ssid,
        wifiQr: `WIFI:T:WPA;S:${ssid};P:${password};;`,
        portalUrl: this.origin,
        expiresAt: new Date(this.deadline).toISOString(),
      },
    });
  }

  allowAttempt(ip) {
    const now = this.clock();
    for (const [key, window] of this.attempts)
      if (now - window.since >= 60000) this.attempts.delete(key);
    if (!this.attempts.has(ip) && this.attempts.size >= 128) return false;
    const window = this.attempts.get(ip) ?? { since: now, count: 0 };
    this.attempts.set(ip, window);
    return ++window.count <= 10;
  }

  async start() {
    if (this.closed || this.server || this.work || this.connecting || this.clock() < this.retryAt) return;
    this.work = (async () => {
      await this.scan();
      if (!this.closed) await this.startPortal();
    })().finally(() => { this.work = null; });
    await this.work;
  }

  async startPortal(error = null) {
    const password = this.credentials?.password ?? randomBytes(18).toString("base64url");
    try {
      const { ssid } = JSON.parse(await this.run(
        "sudo", ["-n", hotspotCommand, "start"],
        { timeoutMs: 38000, input: password + "\n" },
      ));
      if (!/^Hommik-[A-F0-9]{4}$/.test(ssid)) throw new Error("Invalid hotspot identity");
      this.credentials = { ssid, password };
      const address = this.config.hotspotAddress;
      const port = this.config.hotspotPort ?? 8080;
      const server = createServer({ headersTimeout: 5000, requestTimeout: 8000 }, (req, res) => {
        void servePortal(req, res, this, this.origin, this.listenOrigin).catch(() => {
          if (!res.headersSent) sendJson(res, 400, { error: { code: "INVALID_REQUEST", message: "Invalid request." } });
          else res.end();
        });
      });
      this.server = server;
      server.maxConnections = 32;
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, address, resolve);
      });
      this.listenOrigin = `http://${address}:${server.address().port}`;
      this.origin = port === 8080 ? `http://${address}` : this.listenOrigin;
      this.deadline = 0;
      this.touch();
      this.publish({ state: "wifi_setup", network: "none", claimLink: null, error });
    } catch {
      await this.stopPortal();
      this.retryAt = this.clock() + 60000;
      this.credentials = null;
      this.publish({ state: "wifi_setup", network: "none", hotspot: null, claimLink: null, error: "CONNECTION_FAILED" });
    }
  }

  async stopPortal() {
    const server = this.server;
    this.server = null;
    if (server) await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    await this.run("sudo", ["-n", hotspotCommand, "stop"], { timeoutMs: 20000 }).catch(() => {});
  }

  beginConnection() {
    this.connecting = true;
    this.touch();
    this.publish({ state: "connecting", error: null });
  }

  connect(input, security) {
    this.work = (async () => {
      await this.scanTask;
      await this.stopPortal();
      if (this.closed) return;
      try {
        await this.wifi.connect(input.ssid, input.password, {
          hidden: input.hidden, security, verify: true,
        });
        this.online("wifi");
      } catch (error) {
        if (!this.closed) await this.startPortal(setupErrors.has(error.code) ? error.code : "CONNECTION_FAILED");
      }
    })().finally(() => {
      this.connecting = false;
      this.work = null;
    });
  }

  async close() {
    this.closed = true;
    await this.work;
    if (this.server) await this.stopPortal();
  }
}
