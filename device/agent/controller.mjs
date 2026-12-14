import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";
import path from "node:path";
import { clearDirectory, readJson } from "./storage.mjs";
import { deviceInfo, heartbeatHealth } from "./hardware.mjs";
import { run } from "./commands.mjs";
import { requestSetup, setupMetadata } from "./cloud-setup.mjs";
import { measureClockOffset, systemTimeSynced } from "./clock.mjs";
import { Diagnostics } from "./diagnostics.mjs";
export class Controller {
  constructor(
    config,
    state,
    backend,
    {
      wifi,
      brightness,
      rotation,
      updater,
      provisioning,
      runner = run,
      clock = Date.now,
    },
  ) {
    Object.assign(this, {
      config,
      state,
      backend,
      wifi,
      brightness,
      rotation,
      updater,
      provisioning,
      run: runner,
      clock,
    });
    this.uiHeartbeat = 0;
    this.touchResponsive = false;
    this.challenges = new Map();
    this.lastHeartbeat = 0;
    this.busy = false;
    this.lastBrightness = null;
    this.diagnostics = backend.operations
      ? new Diagnostics(backend, state, clock)
      : null;
    this.lastDiagnostics = 0;
    this.recovery = null;
    this.metadata = null;
    this.actions = new Map();
    this.rotationTrial = null;
    this.timeSynced = false;
    this.clockOffsetMs = null;
    this.previewDraftId = null;
    this.lastPreviewRequest = 0;
    this.previewTimer = null;
    this.previewExpires = null;
    this.previewEpoch = 0;
    backend.on("settings", (settings) => {
      void this.applySettings(settings).catch(() => {});
    });
    backend.on("unpaired", () => {
      this.provisioning.setPaired(false);
      void this.endRotationTrial().catch(() => {});
      void this.state.update({ displaySettings: null, currentScene: null });
    });
    backend.on("disabled", () => {
      void this.state.update({ displaySettings: null, currentScene: null });
    });
    backend.on("action", (action) => {
      void this.action(action);
    });
    backend.on("rotation-trial", (payload) => {
      void this.tryRotation(payload).catch(() => {});
    });
    backend.on("paired", () => {
      this.clearDraftPreview();
      this.provisioning.setPaired(true);
      void this.recoverClaim().then(() => {
        this.backend.streamAbort?.abort();
        return this.refresh();
      }).catch(() => {});
    });
    backend.on("frame", ({ event, data }) => {
      if (event === "setup.opened") this.clearDraftPreview();
      if (event === "setup.progress" && ["draft_created", "draft_updated"].includes(data?.step) &&
          data.deviceId === this.state.value.deviceId && data.generation === this.state.value.generation &&
          /^[0-9a-f-]{36}$/i.test(data.draftId ?? ""))
        this.queueDraftPreview(data.draftId);
    });
  }
  clearDraftPreview() {
    this.previewEpoch++;
    clearTimeout(this.previewTimer);
    clearTimeout(this.previewExpires);
    this.previewTimer = null;
    this.previewDraftId = null;
    this.provisioning.setDraftPreview(undefined);
  }
  queueDraftPreview(draftId) {
    this.previewDraftId = draftId;
    if (this.previewTimer || this.previewFetch) return;
    this.previewTimer = setTimeout(() => {
      this.previewTimer = null;
      const activeId = this.previewDraftId;
      if (!activeId || this.state.value.paired) return;
      const epoch = this.previewEpoch;
      this.previewDraftId = null;
      this.lastPreviewRequest = this.clock();
      const layout = this.metadata?.orientation === "landscape" ? "landscape" : "portrait";
      this.previewFetch = this.backend.json(`/api/v1/onboarding/drafts/${activeId}/preview?layout=${layout}`)
        .then((data) => {
          if (epoch !== this.previewEpoch || this.state.value.paired || (this.previewDraftId && this.previewDraftId !== activeId)) return;
          this.provisioning.setDraftPreview({ draftId: activeId, data });
          clearTimeout(this.previewExpires);
          this.previewExpires = setTimeout(() => this.provisioning.setDraftPreview(undefined), 15 * 60 * 1000);
          this.previewExpires.unref();
        }).catch((error) => {
          if (epoch !== this.previewEpoch) return;
          if (error?.status === 404) this.provisioning.setDraftPreview(undefined);
          if (error?.status === 429 && !this.previewDraftId) this.previewDraftId = activeId;
        }).finally(() => {
          this.previewFetch = null;
          if (this.previewDraftId) this.queueDraftPreview(this.previewDraftId);
        });
    }, Math.max(0, this.lastPreviewRequest + 1050 - this.clock()));
    this.previewTimer.unref();
  }
  seal(value) {
    const key = createHash("sha256").update(this.config.localToken).digest(),
      iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key, iv),
      body = Buffer.concat([
        cipher.update(JSON.stringify(value), "utf8"),
        cipher.final(),
      ]);
    return {
      iv: iv.toString("hex"),
      tag: cipher.getAuthTag().toString("hex"),
      body: body.toString("hex"),
    };
  }
  unseal(value) {
    const key = createHash("sha256").update(this.config.localToken).digest(),
      decipher = createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(value.iv, "hex"),
      );
    decipher.setAuthTag(Buffer.from(value.tag, "hex"));
    return JSON.parse(
      Buffer.concat([
        decipher.update(Buffer.from(value.body, "hex")),
        decipher.final(),
      ]).toString("utf8"),
    );
  }
  async register() {
    if (this.state.value.deviceToken) return;
    const info = await deviceInfo(this.config, this.run);
    let response;
    if (this.state.value.pendingReset) {
      const pending = this.unseal(this.state.value.pendingReset),
        r = await this.backend.fetch(
          new URL("/api/v1/devices/register", this.config.backendUrl),
          {
            method: "POST",
            signal: AbortSignal.timeout(8000),
            headers: {
              Authorization: "Bearer " + pending.token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              hardwareSerial: pending.serial,
              reset: true,
            }),
          },
        );
      if (!r.ok)
        throw new Error(
          "Pending factory reset could not clear remote ownership",
        );
      response = await r.json();
    } else
      response = await this.backend.json("/api/v1/devices/register", {
        method: "POST",
        body: {
          hardwareSerial: info.serial,
          appVersion: this.config.agentVersion,
          osVersion: info.osVersion,
        },
      });
    if (
      typeof response.deviceId !== "string" ||
      !/^[a-f0-9]{64}$/.test(response.deviceToken ?? "")
    )
      throw new Error("Invalid registration response");
    await this.state.update({
      deviceId: response.deviceId,
      deviceToken: response.deviceToken,
      pendingReset: null,
      paired: false,
      generation: null,
      lastEventId: null,
    });
    this.backend.streamAbort?.abort();
  }
  async refresh() {
    if (!this.state.value.deviceToken) return;
    const id = this.state.value.deviceId,
      status = await this.backend.json(`/api/v1/devices/${id}/status`);
    if (status.device.paired) {
      await this.backend.json(`/api/v1/devices/${id}/feed`);
      await this.applySettings(status.device.displaySettings);
    }
  }
  recoverClaim() {
    if (this.recovery) return this.recovery;
    const { deviceId, deviceToken } = this.state.value;
    if (!deviceId || !deviceToken) return Promise.resolve(false);
    this.recovery = (async () => {
      const credential = await requestSetup(
        this.backend, this.config, deviceId, deviceToken, "setup-credential", {},
      );
      if (this.state.value.deviceToken !== deviceToken || credential?.deviceId !== deviceId ||
          !/^[a-f0-9]{64}$/.test(credential.deviceToken ?? "") ||
          !Number.isSafeInteger(credential.generation)) return false;
      await this.state.update({
        deviceToken: credential.deviceToken,
        paired: true,
        generation: credential.generation,
        lastEventId: null,
      });
      this.provisioning.setPaired(true);
      this.backend.streamAbort?.abort();
      return true;
    })().catch(() => false).finally(() => { this.recovery = null; });
    return this.recovery;
  }
  async syncClaimLink() {
    if (this.state.value.paired) return;
    const present = this.provisioning.snapshot.claimLink;
    const remaining = Date.parse(present?.expiresAt) - this.clock();
    if (remaining > 120000) return;
    if (!(remaining > 0)) this.provisioning.publish({ claimLink: null });
    const { deviceId, deviceToken } = this.state.value;
    this.metadata ??= setupMetadata(this.config, this.run);
    try {
      const data = await requestSetup(this.backend, this.config, deviceId, deviceToken, "setup-session", await this.metadata);
      const url = new URL(data?.setupUrl);
      if (this.state.value.paired || this.state.value.deviceToken !== deviceToken) return;
      if (!(url.protocol === "https:" || this.config.allowInsecureLoopback && url.protocol === "http:") ||
          url.username || url.password || !/^\/seo\/[A-Za-z0-9_-]{22}$/.test(url.pathname) ||
          !/^[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}$/.test(data.shortCode ?? "") ||
          !(Date.parse(data.expiresAt) > this.clock())) throw new Error("Invalid setup session");
      this.provisioning.publish({
        claimLink: { setupUrl: url.href, shortCode: data.shortCode, expiresAt: data.expiresAt },
      });
    } catch (error) {
      if ([401, 409].includes(error.status)) await this.recoverClaim();
    }
  }
  async applySettings(settings) {
    if (!settings) return;
    this.backend.operations?.record("display", "display.settings");
    await this.state.update({ displaySettings: settings });
    if (this.rotationTrial && settings.rotationDegrees === this.rotationTrial.rotationDegrees) {
      clearTimeout(this.rotationTrial.timer);
      this.rotationTrial = null;
    }
    if (this.rotation.rotation !== settings.rotationDegrees)
      await this.rotation.apply(settings.rotationDegrees);
    await this.nightBrightness();
  }
  async endRotationTrial() {
    if (!this.rotationTrial) return;
    clearTimeout(this.rotationTrial.timer);
    this.rotationTrial = null;
    await this.rotation.endPreview();
  }
  async tryRotation(payload) {
    const { trial, deviceId, generation } = payload ?? {};
    if (deviceId !== this.state.value.deviceId || generation !== this.state.value.generation ||
        !trial || !/^[A-Za-z0-9_-]{1,100}$/.test(trial.id ?? "") ||
        ![0, 90, 180, 270].includes(trial.rotationDegrees) ||
        !(Date.parse(trial.expiresAt) > this.clock()) ||
        this.rotationTrial || this.actions.has(trial.id)) return;
    this.actions.set(trial.id, Date.parse(trial.expiresAt));
    const ack = `/api/v1/devices/${deviceId}/rotation/${trial.id}/ack`;
    try {
      await this.rotation.preview(trial.rotationDegrees);
      this.rotationTrial = {
        ...trial,
        timer: setTimeout(() => { void this.endRotationTrial().catch(() => {}); }, 15000),
      };
      this.rotationTrial.timer.unref();
    } catch {
      await this.backend.json(ack, { method: "POST", body: { applied: false } }).catch(() => {});
      return;
    }
    await this.backend.json(ack, { method: "POST", body: { applied: true } }).catch(() => {});
  }
  async nightBrightness() {
    const s = this.state.value.displaySettings;
    if (!s) return;
    const time = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: this.config.timezone,
      }).format(new Date(this.clock())),
      night =
        s.nightMode.enabled &&
        (s.nightMode.from > s.nightMode.to
          ? time >= s.nightMode.from || time < s.nightMode.to
          : time >= s.nightMode.from && time < s.nightMode.to),
      level = night
        ? s.nightMode.behaviour === "off"
          ? 0
          : s.nightMode.brightness
        : s.dayBrightness;
    if (this.lastBrightness !== level) {
      await this.brightness.set(level);
      this.lastBrightness = level;
    }
  }
  async action(action) {
    const now = this.clock();
    for (const [id, expires] of this.actions)
      if (expires <= now) this.actions.delete(id);
    if (
      !action ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(action.id ?? "") ||
      !["reload", "reboot", "identify", "wifi-setup", "unpair", "factory-reset"].includes(action.type) ||
      !(Date.parse(action.expiresAt) > now) ||
      this.actions.has(action.id)
    )
      return;
    this.actions.set(action.id, Date.parse(action.expiresAt));
    try {
      this.backend.operations?.record("agent", "device.action.started");
      if (action.type === "reload")
        await this.run("systemctl", [
          "--user",
          "restart",
          "hommik-browser.service",
        ]);
      else if (action.type === "identify") {
        const previous = await this.brightness.get();
        try {
          for (const level of [10, 100, 10, 100]) {
            await this.brightness.set(level);
            await new Promise((resolve) => setTimeout(resolve, 300));
          }
        } finally {
          await this.brightness.set(previous.brightness);
        }
      }
      await this.backend.json(
        `/api/v1/devices/${this.state.value.deviceId}/actions/${action.id}/ack`,
        { method: "POST", body: { status: "completed" } },
      );
      if (action.type === "reboot")
        await this.run("sudo", ["-n", "/usr/bin/systemctl", "reboot"]);
      if (action.type === "wifi-setup") await this.provisioning.force();
      if (action.type === "factory-reset") await this.factoryReset();
      this.backend.operations?.record("agent", "device.action.completed");
    } catch {
      this.backend.operations?.record(
        "agent",
        "device.action.failed",
        "ACTION_FAILED",
        "error",
      );
      await this.backend
        .json(
          `/api/v1/devices/${this.state.value.deviceId}/actions/${action.id}/ack`,
          {
            method: "POST",
            body: {
              status: "failed",
              error: "The fixed device action failed.",
            },
          },
        )
        .catch(() => {});
    }
  }
  challenge() {
    const challenge = randomBytes(32).toString("hex"),
      at = this.clock();
    this.challenges.clear();
    this.challenges.set(challenge, at);
    return {
      challenge,
      notBefore: new Date(at + 4000).toISOString(),
      expiresAt: new Date(at + 30000).toISOString(),
      requiredHoldMs: 4000,
    };
  }
  async reset(input) {
    const at = this.challenges.get(input.challenge);
    this.challenges.delete(input.challenge);
    if (
      at === undefined ||
      this.clock() - at < 4000 ||
      this.clock() - at > 30000 ||
      !Number.isFinite(input.heldMs) ||
      input.heldMs < 4000
    )
      throw Object.assign(
        new Error("Hold the confirmation for at least four seconds"),
        { status: 400 },
      );
    return this.factoryReset();
  }
  async factoryReset() {
    const info = await deviceInfo(this.config, this.run),
      token = this.state.value.deviceToken,
      pendingReset = token
        ? this.seal({ token, serial: info.serial })
        : this.state.value.pendingReset;
    await this.backend.cache.purge();
    this.backend.frames = [];
    await this.state.update({
      deviceId: null,
      deviceToken: null,
      pendingReset,
      paired: false,
      displaySettings: null,
      currentScene: null,
      lastEventId: null,
      lastDataAt: null,
      update: null,
    });
    this.backend.streamAbort?.abort();
    // Revoke remote ownership before forgetting the working Wi-Fi connection.
    // If offline, the sealed credential is used only to finish this reset later.
    if (pendingReset) await this.register().catch(() => {});
    await this.wifi.forgetAll();
    await this.run("systemctl", [
      "--user",
      "stop",
      "hommik-browser.service",
    ]).catch(() => {});
    await clearDirectory(path.join(this.config.dataDir, "chromium"));
    setTimeout(() => {
      void this.run("systemctl", [
        "--user",
        "start",
        "hommik-browser.service",
      ]).catch(() => {});
    }, 1000);
    return { reset: true };
  }
  ui(input) {
    if (
      typeof input.touchResponsive !== "boolean" ||
      typeof input.appVersion !== "string" ||
      input.appVersion.length > 80
    )
      throw Object.assign(new Error("Invalid renderer heartbeat"), {
        status: 400,
      });
    this.uiHeartbeat = this.clock();
    this.touchResponsive = input.touchResponsive;
    const metric = (sample, max) => Number.isFinite(sample) && sample >= 0 && sample <= max ? sample : null;
    this.frameMetrics = {
      transitionFrameP95Ms: metric(input.transitionFrameP95Ms, 10000),
      droppedFramePercent: metric(input.droppedFramePercent, 100),
    };
    void this.state.update({ appVersion: input.appVersion });
    return { accepted: true };
  }
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const marker = await readJson(path.join(this.config.dataDir, "boot-reset.json"));
      if (/^[a-f0-9-]{36}$/.test(marker?.bootId ?? "") && this.state.value.bootResetId !== marker.bootId) {
        await this.factoryReset();
        await this.state.update({ bootResetId: marker.bootId });
      }
      const online = await this.provisioning.observeLink(
        await this.wifi.uplink(), !!this.state.value.paired,
      );
      if (!online) {
        await this.nightBrightness();
        return;
      }
      await this.register();
      await this.syncClaimLink();
      if (this.clock() - this.lastHeartbeat >= 60000) {
        this.lastHeartbeat = this.clock();
        const [health, timeSynced] = await Promise.all([
          heartbeatHealth(this.config, this.state.value, this.run),
          systemTimeSynced(this.run),
        ]);
        if (timeSynced && !this.timeSynced) this.clockOffsetMs = null;
        this.timeSynced = timeSynced;
        const sentAt = this.clock();
        const result = await this.backend.json(
          `/api/v1/devices/${this.state.value.deviceId}/heartbeat`,
          {
            method: "POST",
            body: { ...health, ...(this.clock() - this.uiHeartbeat < 90000 ? this.frameMetrics : {}), timeSynced, clockOffsetMs: this.clockOffsetMs },
          },
        );
        this.clockOffsetMs = measureClockOffset(sentAt, this.clock(), result.serverTime);
        if (!result.paired) {
          this.provisioning.setPaired(false);
          await this.backend.cache.purge();
          this.backend.frames = [];
          if (this.state.value.paired || this.state.value.generation !== result.generation) {
            await this.state.update({
              paired: false, generation: result.generation,
              displaySettings: null, currentScene: null,
            });
          }
        } else if (
          !this.state.value.paired ||
          this.state.value.generation !== result.generation
        ) {
          await this.backend.cache.purge();
          this.backend.frames = [];
          await this.state.update({
            paired: true,
            generation: result.generation,
          });
          this.provisioning.setPaired(true);
          this.diagnostics?.clear();
          await this.refresh();
        }
        for (const action of result.actions ?? []) await this.action(action);
      }
      if (this.diagnostics && this.clock() - this.lastDiagnostics >= 30000) {
        this.lastDiagnostics = this.clock();
        await this.diagnostics.poll();
      }
      await this.nightBrightness();
      if (this.state.value.lastError)
        await this.state.update({ lastError: null });
    } catch (error) {
      if (error?.status === 401) await this.recoverClaim();
      await this.state
        .update({
          lastError: `DEVICE_SYNC_FAILED${Number.isInteger(error?.status) ? ":" + error.status : ""}`,
        })
        .catch(() => {});
    } finally {
      this.busy = false;
    }
  }
}
