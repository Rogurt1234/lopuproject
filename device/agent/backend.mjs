import { EventEmitter } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { OfflineCache } from "./cache.mjs";
import path from "node:path";
import { responseJson } from "./http.mjs";
import { OperationalLog } from "./diagnostics.mjs";
export class Backend extends EventEmitter {
  constructor(config, state, { fetcher = fetch, clock = Date.now } = {}) {
    super();
    this.config = config;
    this.state = state;
    this.fetch = fetcher;
    this.clock = clock;
    this.cache = new OfflineCache(
      path.join(config.dataDir, "cache"),
      state,
      clock,
    );
    this.online = false;
    this.lastSuccessAt = null;
    this.lastDataAt = null;
    this.running = false;
    this.streamAbort = null;
    this.frames = [];
    this.failures = 0;
    this.retryAt = 0;
    this.feedEpoch = 0;
    this.feedRefresh = null;
    this.operations = new OperationalLog(clock);
    this.operations.record("agent", "agent.started");
  }
  async narrationAudio(route) {
    if (
      !/^\/api\/v1\/narration\/audio\/[a-f0-9]{64}$/.test(route) ||
      !this.state.value.paired
    )
      return {
        status: 403,
        body: {
          error: {
            code: "DEVICE_SCOPE_FORBIDDEN",
            message: "Pair this display first.",
          },
        },
      };
    const generation = this.state.value.generation;
    try {
      const response = await this.fetch(
        new URL(route, this.config.backendUrl),
        {
          signal: AbortSignal.timeout(8000),
          redirect: "error",
          headers: {
            Accept: "audio/wav",
            Authorization: "Bearer " + this.state.value.deviceToken,
          },
        },
      );
      if (
        generation !== this.state.value.generation ||
        !this.state.value.paired
      )
        return {
          status: 409,
          body: {
            error: {
              code: "PRIVATE_CONTEXT_CHANGED",
              message: "Display ownership changed.",
            },
          },
        };
      if (!response.ok) {
        const body = await responseJson(response);
        if (
          generation !== this.state.value.generation ||
          !this.state.value.paired
        )
          return {
            status: 409,
            body: {
              error: {
                code: "PRIVATE_CONTEXT_CHANGED",
                message: "Display ownership changed.",
              },
            },
          };
        return { status: response.status, body };
      }
      if (
        !/^audio\/wav(?:;|$)/i.test(
          response.headers.get("content-type") ?? "",
        ) ||
        Number(response.headers.get("content-length")) > 16 * 1024 * 1024
      )
        throw new Error("Invalid narration response");
      const reader = response.body?.getReader(),
        parts = [];
      if (!reader) throw new Error("Missing narration response");
      let total = 0;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.length;
          if (total > 16 * 1024 * 1024) throw new Error("Narration too large");
          parts.push(part.value);
        }
      } finally {
        await reader.cancel().catch(() => undefined);
      }
      if (
        generation !== this.state.value.generation ||
        !this.state.value.paired
      )
        return {
          status: 409,
          body: {
            error: {
              code: "PRIVATE_CONTEXT_CHANGED",
              message: "Display ownership changed.",
            },
          },
        };
      const bytes = Buffer.concat(parts);
      if (
        bytes.length < 44 ||
        bytes.toString("ascii", 0, 4) !== "RIFF" ||
        bytes.toString("ascii", 8, 12) !== "WAVE"
      )
        throw new Error("Invalid narration WAV");
      return {
        status: 200,
        bytes,
        stale: response.headers.get("x-hommik-stale") === "true",
      };
    } catch {
      return {
        status: 503,
        body: {
          error: {
            code: "NARRATION_UNAVAILABLE",
            message: "Narration is unavailable while offline.",
          },
        },
      };
    }
  }
  async imageBytes(route, accept = "image/webp") {
    const target = new URL(route, this.config.backendUrl);
    const map = /^\/api\/v1\/display\/map\/[A-Za-z0-9:_-]{1,160}$/.test(target.pathname);
    const variant = /^\/api\/v1\/display\/image\/[a-f0-9]{64}\/(?:720x1280|1080x1920|1280x800|1920x1080)\.(?:webp|avif)$/.test(target.pathname);
    const maxBytes = variant ? 150000 : 2097152;
    const error = (status, code, message) => ({
      status,
      body: { error: { code, message } },
    });
    if (
      target.origin !== new URL(this.config.backendUrl).origin ||
      (target.pathname !== "/api/v1/img" && !map && !variant) ||
      !this.state.value.paired
    )
      return error(403, "DEVICE_SCOPE_FORBIDDEN", "Pair this display first.");
    const captured = {
      id: this.state.value.deviceId,
      token: this.state.value.deviceToken,
      generation: this.state.value.generation,
    };
    const changed = () =>
      !this.state.value.paired ||
      captured.id !== this.state.value.deviceId ||
      captured.token !== this.state.value.deviceToken ||
      captured.generation !== this.state.value.generation;
    try {
      const response = await this.fetch(target, {
        signal: AbortSignal.timeout(8000),
        redirect: "error",
        headers: {
          Accept:
            typeof accept === "string" ? accept.slice(0, 200) : "image/webp",
          Authorization: "Bearer " + captured.token,
        },
      });
      if (changed()) {
        await response.body?.cancel();
        return error(409, "OWNERSHIP_CHANGED", "Display ownership changed.");
      }
      if (!response.ok) {
        const body = await responseJson(response, 65536);
        return changed()
          ? error(409, "OWNERSHIP_CHANGED", "Display ownership changed.")
          : { status: response.status, body };
      }
      const contentType = response.headers.get("content-type")?.split(";")[0];
      if (
        !(map ? ["image/png"] : ["image/webp", "image/avif"]).includes(contentType) ||
        Number(response.headers.get("content-length")) > maxBytes
      ) {
        await response.body?.cancel();
        throw new Error("Invalid image");
      }
      const reader = response.body?.getReader(),
        parts = [];
      let total = 0;
      if (!reader) throw new Error("Empty image");
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > maxBytes) throw new Error("Image too large");
          parts.push(part.value);
        }
      } finally {
        await reader.cancel().catch(() => undefined);
      }
      if (changed())
        return error(409, "OWNERSHIP_CHANGED", "Display ownership changed.");
      const bytes = Buffer.concat(parts);
      if (
        contentType === "image/png" ? bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" : contentType === "image/webp"
          ? bytes.subarray(0, 4).toString() !== "RIFF" ||
            bytes.subarray(8, 12).toString() !== "WEBP"
          : bytes.subarray(4, 8).toString() !== "ftyp" ||
            !bytes.subarray(8, 32).toString().includes("avif")
      )
        throw new Error("Invalid image bytes");
      return {
        status: 200,
        bytes,
        contentType,
        stale: response.headers.get("x-hommik-stale") === "true",
      };
    } catch {
      return changed()
        ? error(409, "OWNERSHIP_CHANGED", "Display ownership changed.")
        : error(503, "UPSTREAM_UNAVAILABLE", "Image unavailable.");
    }
  }
  async refreshFeed() {
    if (this.feedRefresh) return this.feedRefresh;
    if (!this.state.value.paired || !this.state.value.deviceId) return;
    this.feedRefresh = (async () => {
      let revision;
      do {
        revision = this.feedEpoch;
        await this.request(`/api/v1/devices/${this.state.value.deviceId}/feed`);
      } while (revision !== this.feedEpoch && this.state.value.paired);
    })().finally(() => {
      this.feedRefresh = null;
    });
    return this.feedRefresh;
  }
  async request(
    route,
    {
      method = "GET",
      body,
      accept = "application/json",
      contentType = "application/json",
      language,
    } = {},
  ) {
    const canonicalMedia = "application/vnd.hommik.v2+json",
      target = new URL(route, this.config.backendUrl),
      capabilityRequest = target.pathname === "/api/v1/capabilities",
      scoped =
        capabilityRequest ||
        target.pathname === "/api/v1/client-errors" ||
        target.pathname === "/api/v1/img/info" ||
        /^\/api\/v1\/devices\/[^/]+\/images(?:\/|$)/.test(target.pathname) ||
        accept.toLowerCase().includes(canonicalMedia) ||
        contentType === canonicalMedia;
    if (
      scoped &&
      (target.origin !== new URL(this.config.backendUrl).origin ||
        !target.pathname.startsWith("/api/v1/"))
    )
      throw Object.assign(
        new Error("Endpoint is outside the local device scope"),
        { status: 403, code: "DEVICE_SCOPE_FORBIDDEN" },
      );
    const captured = {
      id: this.state.value.deviceId,
      token: this.state.value.deviceToken,
      generation: this.state.value.generation,
      paired: this.state.value.paired,
    };
    const transient =
      scoped ||
      target.pathname === "/api/v1/time" ||
      /^\/api\/v1\/onboarding\/drafts\/[^/]+\/preview$/.test(target.pathname) ||
      /\/devices\/[^/]+\/(?:remote-qr|now-showing)(?:\?|$)/.test(route) ||
      /\/devices\/[^/]+\/(?:log-requests(?:\/|$)|broadcasts(?:\?|$)|analytics-settings(?:\?|$)|experiments(?:\/|\?|$)|releases(?:\/|\?|$))/.test(
        route,
      );
    const epoch = this.cache.epoch,
      requestGeneration =
        method === "POST" &&
        (target.pathname === "/api/v1/client-errors" ||
          /^\/api\/v1\/devices\/[^/]+\/(?:images\/[^/]+\/url|feedback|translations|narration|coverage|story-summary|analytics\/events|experiments\/[^/]+\/events|releases\/[^/]+\/seen)(?:\?|$)/.test(
            route,
          ))
          ? this.state.value.generation
          : null,
      feedEpoch = this.feedEpoch,
      householdEpoch = this.cache.householdEpoch,
      ownershipChanged = () => ({
        status: 409,
        body: {
          error: {
            code: "OWNERSHIP_CHANGED",
            message: "Display ownership changed.",
          },
        },
        headers: {},
        offline: false,
      }),
      changed = () =>
        epoch !== this.cache.epoch ||
        captured.id !== this.state.value.deviceId ||
        captured.token !== this.state.value.deviceToken ||
        captured.generation !== this.state.value.generation ||
        captured.paired !== this.state.value.paired,
      privateChanged = () =>
        this.cache.privateKey(route) &&
        householdEpoch !== this.cache.householdEpoch,
      contextChanged = () => ({
        status: 409,
        body: {
          error: {
            code: "PRIVATE_CONTEXT_CHANGED",
            message: "Shared content changed; reload it.",
          },
        },
        headers: {},
        offline: false,
      });
    let failure;
    for (let attempt = 0; attempt < (method === "GET" ? 2 : 1); attempt++) {
      if (scoped && changed()) return ownershipChanged();
      if (this.retryAt > this.clock()) {
        failure = new Error("Backend circuit is open");
        break;
      }
      try {
        const token = scoped ? captured.token : this.state.value.deviceToken;
        const response = await this.fetch(target, {
          method,
          signal: AbortSignal.timeout(8000),
          redirect: "error",
          headers: {
            Accept: accept,
            ...(language ? { "Accept-Language": language } : {}),
            ...(requestGeneration === null
              ? {}
              : { "X-Hommik-Generation": String(requestGeneration) }),
            ...(token ? { Authorization: "Bearer " + token } : {}),
            ...(body === undefined ? {} : { "Content-Type": contentType }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        if (scoped && changed()) {
          await response.body?.cancel();
          return ownershipChanged();
        }
        const responseType = response.headers
            .get("content-type")
            ?.split(";")[0]
            ?.trim()
            .toLowerCase(),
          responseGeneration = response.headers.get("x-hommik-generation"),
          serverTime = response.headers.get("x-server-time-ms"),
          replyHeaders = scoped
            ? {
                "Content-Type":
                  responseType === canonicalMedia
                    ? canonicalMedia
                    : "application/json",
                "Cache-Control": "private, no-store",
                Vary: "Accept, Accept-Language",
                ...(response.headers.get("retry-after")
                  ? { "Retry-After": response.headers.get("retry-after") }
                  : {}),
                ...(responseGeneration !== null
                  ? { "X-Hommik-Generation": responseGeneration }
                  : {}),
              }
            : {};
        if (/^\d{1,15}$/.test(serverTime ?? "")) replyHeaders["X-Server-Time-Ms"] = serverTime;
        let payload;
        try {
          payload = await responseJson(response);
        } catch {
          throw new Error("Invalid backend response");
        }
        if (scoped && changed()) return ownershipChanged();
        if (capabilityRequest && response.ok) {
          const context =
            responseType === canonicalMedia
              ? payload?.data?.context
              : payload?.context;
          const validGeneration =
            responseGeneration !== null &&
            /^\d+$/.test(responseGeneration) &&
            Number.isSafeInteger(Number(responseGeneration));
          if (
            !validGeneration ||
            context?.kind !== "device" ||
            context.deviceId !== captured.id ||
            typeof context.paired !== "boolean"
          )
            throw new Error("Invalid backend capability response");
          if (
            context.paired !== captured.paired ||
            (captured.paired &&
              Number(responseGeneration) !== captured.generation)
          ) {
            await this.cache.purge();
            this.frames = [];
            this.operations.clear();
            this.emit("unpaired");
            return ownershipChanged();
          }
        }
        if (
          scoped &&
          response.ok &&
          captured.paired &&
          responseType === canonicalMedia &&
          Number.isSafeInteger(payload?.data?.generation) &&
          payload.data.generation !== captured.generation
        ) {
          await this.cache.purge();
          this.frames = [];
          this.operations.clear();
          this.emit("unpaired");
          return ownershipChanged();
        }
        if (
          requestGeneration !== null &&
          requestGeneration !== this.state.value.generation
        )
          return contextChanged();
        if (
          response.status === 403 &&
          payload?.error?.code === "ACCOUNT_DISABLED"
        ) {
          await this.cache.purge();
          this.frames = [];
          this.streamAbort?.abort();
          this.emit("disabled");
          return {
            status: response.status,
            body: payload,
            headers: replyHeaders,
            offline: false,
          };
        }
        if (
          response.status === 401 ||
          (response.status === 403 &&
            ![
              "DEVICE_HOUSEHOLD_REQUIRED",
              "HOUSEHOLD_OWNER_REQUIRED",
              "HOUSEHOLD_NOT_FOUND",
              "DEVICE_SCOPE_FORBIDDEN",
              "DIAGNOSTIC_CONSENT_REQUIRED",
              "DIAGNOSTIC_CONSENT_EXPIRED",
            ].includes(payload?.error?.code) &&
            !(
              capabilityRequest &&
              payload?.error?.code === "FLAG_CONTEXT_FORBIDDEN"
            )) ||
          (response.status === 409 &&
            payload?.error?.code === "OWNERSHIP_CHANGED")
        ) {
          await this.cache.purge();
          this.frames = [];
          this.operations.clear();
          this.emit("unpaired");
          return {
            status: response.status,
            body: payload,
            headers: replyHeaders,
            offline: false,
          };
        }
        if (
          (scoped && response.status >= 500) ||
          (response.status === 503 &&
            ["FEATURE_DISABLED", "FEATURE_FLAGS_UNAVAILABLE"].includes(
              payload?.error?.code,
            ))
        ) {
          this.online = true;
          this.failures = 0;
          this.retryAt = 0;
          this.lastSuccessAt = new Date(this.clock()).toISOString();
          return {
            status: response.status,
            body: payload,
            headers: replyHeaders,
            offline: false,
          };
        }
        if (response.status >= 500) throw new Error("Backend is unavailable");
        if (
          method === "GET" &&
          route.endsWith("/feed") &&
          feedEpoch !== this.feedEpoch
        )
          return {
            status: 409,
            body: {
              error: {
                code: "FEED_CHANGED",
                message: "The playlist changed; reload it.",
              },
            },
            headers: {},
            offline: false,
          };
        if (privateChanged()) return contextChanged();
        if (response.ok && epoch !== this.cache.epoch)
          return {
            status: 409,
            body: {
              error: {
                code: "OWNERSHIP_CHANGED",
                message: "Display ownership changed.",
              },
            },
            headers: {},
            offline: false,
          };
        if (!this.online) this.operations.record("backend", "backend.online");
        this.online = true;
        this.failures = 0;
        this.retryAt = 0;
        this.lastSuccessAt = new Date(this.clock()).toISOString();
        if (
          !scoped &&
          response.ok &&
          route.endsWith("/status") &&
          payload?.device
        ) {
          if (
            !payload.device.paired ||
            (this.state.value.generation !== undefined &&
              this.state.value.generation !== null &&
              this.state.value.generation !== payload.generation)
          )
            await this.cache.purge();
          await this.state.update({
            paired: payload.device.paired,
            generation: payload.generation,
          });
        }
        if (
          response.ok &&
          method === "GET" &&
          epoch === this.cache.epoch &&
          !transient
        ) {
          if (route.endsWith("/feed")) {
            await this.cache.claim(payload);
            for (const scene of payload.scenes ?? []) {
              const image = scene.type === "news" ? scene.data?.imageUrl : null;
              if (image) {
                const url = new URL(image, this.config.backendUrl),
                  match = /^\/api\/v1\/media\/([a-f0-9]{64})\.webp$/.exec(
                    url.pathname,
                  );
                if (match) {
                  scene.data.imageUrl = url.pathname;
                  void this.prefetchImage(match[1]);
                }
              }
            }
            await this.state.update({
              displaySettings: payload.displaySettings,
            });
            this.emit("settings", payload.displaySettings);
          }
          if (this.cache.valid()) {
            await this.cache.put(
              route,
              payload,
              {},
              payload.updatedAt ?? payload.generatedAt,
              route.endsWith("/feed") ? feedEpoch : undefined,
            );
            this.lastDataAt =
              payload.updatedAt ?? payload.generatedAt ?? this.lastSuccessAt;
            await this.state.update({ lastDataAt: this.lastDataAt });
          }
        }
        if (
          method === "GET" &&
          route.endsWith("/feed") &&
          feedEpoch !== this.feedEpoch
        )
          return {
            status: 409,
            body: {
              error: {
                code: "FEED_CHANGED",
                message: "The playlist changed; reload it.",
              },
            },
            headers: {},
            offline: false,
          };
        if (privateChanged()) return contextChanged();
        if (scoped && changed()) return ownershipChanged();
        return {
          status: response.status,
          body: payload,
          headers: replyHeaders,
          offline: false,
        };
      } catch (e) {
        failure = e;
        if (this.online)
          this.operations.record(
            "backend",
            "backend.offline",
            "REQUEST_FAILED",
            "warn",
          );
        this.online = false;
        if (++this.failures >= 5) this.retryAt = this.clock() + 30000;
        if (attempt === 0 && method === "GET") await delay(200);
      }
    }
    if (scoped && changed()) return ownershipChanged();
    if (privateChanged()) return contextChanged();
    if (method === "GET" && !transient) {
      const entry = await this.cache.get(route);
      if (entry)
        return {
          status: 200,
          body:
            entry.body &&
            typeof entry.body === "object" &&
            !Array.isArray(entry.body)
              ? {
                  ...entry.body,
                  ...("stale" in entry.body ? { stale: true } : {}),
                }
              : entry.body,
          headers: { "X-Hommik-Offline": "true", "X-Data-As-Of": entry.asOf },
          offline: true,
        };
    }
    throw Object.assign(
      new Error("Backend unavailable; no valid offline data"),
      { status: 503, cause: failure },
    );
  }
  async json(route, options) {
    const response = await this.request(route, options);
    if (response.status >= 400)
      throw Object.assign(
        new Error(response.body?.error?.message ?? "Backend request failed"),
        { status: response.status, code: response.body?.error?.code },
      );
    return response.body;
  }
  async prefetchImage(key) {
    const epoch = this.cache.epoch;
    if (await this.cache.image(key)) return;
    try {
      const response = await this.fetch(
        new URL(`/api/v1/media/${key}.webp`, this.config.backendUrl),
        {
          headers: { Authorization: "Bearer " + this.state.value.deviceToken },
          signal: AbortSignal.timeout(8000),
          redirect: "error",
        },
      );
      if ([401, 403].includes(response.status)) {
        await this.cache.purge();
        return;
      }
      if (
        !response.ok ||
        !response.headers.get("content-type")?.startsWith("image/webp")
      )
        return;
      const parts = [];
      let total = 0;
      for await (const chunk of response.body) {
        total += chunk.length;
        if (total > 2 * 1024 * 1024) return;
        parts.push(chunk);
      }
      if (epoch === this.cache.epoch)
        await this.cache.putImage(key, Buffer.concat(parts));
    } catch {}
  }
  async stream() {
    this.running = true;
    while (this.running) {
      try {
        if (!this.state.value.deviceToken) {
          await delay(1000);
          continue;
        }
        this.streamAbort = new AbortController();
        const handshake = setTimeout(() => this.streamAbort?.abort(), 8000);
        let response;
        try {
          response = await this.fetch(
            new URL(this.state.value.paired ? "/api/v1/stream" : "/api/v1/stream?topics=device", this.config.backendUrl),
            {
              signal: this.streamAbort.signal,
              redirect: "error",
              headers: {
                Authorization: "Bearer " + this.state.value.deviceToken,
                ...(this.state.value.lastEventId
                  ? { "Last-Event-ID": String(this.state.value.lastEventId) }
                  : {}),
              },
            },
          );
        } finally {
          clearTimeout(handshake);
        }
        if ([401, 403].includes(response.status)) {
          const error = await responseJson(response).catch(() => null);
          await this.cache.purge();
          this.frames = [];
          this.operations.clear();
          this.emit(
            error?.error?.code === "ACCOUNT_DISABLED" ? "disabled" : "unpaired",
          );
          throw new Error("Device credential rejected");
        }
        if (response.status === 409) {
          await this.state.update({ lastEventId: null });
          throw new Error("Replay expired");
        }
        if (
          !response.ok ||
          !response.headers.get("content-type")?.includes("text/event-stream")
        )
          throw new Error("Stream unavailable");
        let pending = "",
          lastChunk = this.clock();
        const watchdog = setInterval(() => {
          if (this.clock() - lastChunk > 60000) this.streamAbort?.abort();
        }, 10000);
        try {
          const decoder = new TextDecoder();
          for await (const chunk of response.body) {
            lastChunk = this.clock();
            pending += decoder
              .decode(chunk, { stream: true })
              .replace(/\r\n/g, "\n");
            if (pending.length > 2 * 1024 * 1024)
              throw new Error("Stream frame too large");
            let end;
            while ((end = pending.indexOf("\n\n")) >= 0) {
              const frame = pending.slice(0, end);
              pending = pending.slice(end + 2);
              const event = /^event: (.+)$/m.exec(frame)?.[1],
                id = /^id: (\d+)$/m.exec(frame)?.[1],
                data = frame
                  .split("\n")
                  .filter((l) => l.startsWith("data: "))
                  .map((l) => l.slice(6))
                  .join("\n");
              if (!event || !data) continue;
              const payload = JSON.parse(data);
              if (event === "device.unpaired") {
                await this.cache.purge();
                this.frames = [];
                this.operations.clear();
                await this.state.update({ paired: false, generation: payload.generation });
                this.emit("unpaired");
              }
              if (event === "device.paired") {
                await this.cache.purge();
                await this.state.update({
                  paired: true,
                  generation: payload.generation,
                });
                this.emit("paired");
              }
              if (event === "device.settings") {
                await this.state.update({ displaySettings: payload.settings });
                this.emit("settings", payload.settings);
              }
              if (event === "device.action")
                this.emit("action", payload.action);
              if (event === "device.rotation.trial")
                this.emit("rotation-trial", payload);
              if (
                (event === "device.feed.updated" || event === "profile.changed") &&
                payload.deviceId === this.state.value.deviceId &&
                payload.generation === this.state.value.generation
              ) {
                this.feedEpoch++;
                void this.refreshFeed().catch(() => {});
              }
              if (event === "feed.updated" && this.state.value.paired) {
                const current = await this.cache.get(`/api/v1/devices/${this.state.value.deviceId}/feed`);
                if (current?.body?.feedVersion !== payload.feedVersion) void this.refreshFeed().catch(() => {});
              }
              if (
                (event === "device.household.updated" &&
                  payload.reset === true) ||
                event === "device.agenda.updated"
              ) {
                await this.cache.invalidateHousehold();
                this.feedEpoch++;
                void this.refreshFeed().catch(() => {});
                this.frames = this.frames.filter(
                  (f) =>
                    ![
                      "device.household.updated",
                      "device.agenda.updated",
                    ].includes(f.event),
                );
                this.emit("household-reset");
              }
              if (id) await this.state.update({ lastEventId: Number(id) });
              const message = { id: id ?? null, event, data: payload };
              this.frames.push(message);
              if (this.frames.length > 256) this.frames.shift();
              this.emit("frame", message);
            }
          }
        } finally {
          clearInterval(watchdog);
        }
      } catch {
        if (this.running) await delay(3000);
      }
    }
  }
  stop() {
    this.running = false;
    this.streamAbort?.abort();
  }
  frameVisible(frame) {
    if (frame.event !== "device.broadcast") return true;
    return (
      this.state.value.paired &&
      frame.data?.deviceId === this.state.value.deviceId &&
      frame.data?.generation === this.state.value.generation &&
      Number.isFinite(Date.parse(frame.data?.broadcast?.expiresAt)) &&
      Date.parse(frame.data.broadcast.expiresAt) > this.clock()
    );
  }
  async replayFrames(cursor) {
    let active = new Set();
    if (
      this.frames.some(
        (frame) =>
          frame.event === "device.broadcast" && this.frameVisible(frame),
      )
    ) {
      try {
        const body = await this.json(
          `/api/v1/devices/${this.state.value.deviceId}/broadcasts`,
        );
        active = new Set((body.broadcasts ?? []).map((row) => row.id));
      } catch {
        /* No private broadcast replay without an authoritative online check. */
      }
    }
    this.frames = this.frames.filter(
      (frame) =>
        this.frameVisible(frame) &&
        (frame.event !== "device.broadcast" ||
          active.has(frame.data.broadcast.id)),
    );
    return this.frames.filter((frame) => frame.id && Number(frame.id) > cursor);
  }
  status(update = null) {
    const asOf = this.lastDataAt ?? this.state.value.lastDataAt ?? null,
      time = asOf
        ? new Intl.DateTimeFormat("et-EE", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: this.config.timezone,
          }).format(new Date(asOf))
        : null;
    return {
      deviceId: this.state.value.deviceId ?? null,
      online: this.online,
      lastSuccessAt: this.lastSuccessAt,
      lastDataAt: asOf,
      offline: !this.online,
      statusText_et: this.online
        ? "Ühendatud"
        : time
          ? `Ühendus puudub · andmed ${time} seisuga`
          : "Ühendus puudub · salvestatud andmeid pole",
      statusText_en: this.online
        ? "Connected"
        : time
          ? `Offline · data as of ${time}`
          : "Offline · no cached data",
      paired: Boolean(this.state.value.paired),
      update,
    };
  }
}
