import { createServer } from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config.mjs";
import { StateStore, equal } from "./storage.mjs";
import { Backend } from "./backend.mjs";
import { Wifi } from "./wifi.mjs";
import { Brightness, deviceInfo } from "./hardware.mjs";
import { Rotation } from "./rotation.mjs";
import { Updater } from "./ota.mjs";
import { Controller } from "./controller.mjs";
import { Provisioning } from "./provisioning.mjs";
import { HomeBridge } from "./home.mjs";
import { ReleaseNotes } from "./release-notes.mjs";
import { run } from "./commands.mjs";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};
import { readJsonBody as body, sendJson as json } from "./http.mjs";
export async function createAgent(
  config,
  { fetcher = fetch, runner = run, clock = Date.now, background = true } = {},
) {
  const state = await StateStore.open(path.join(config.dataDir, "state.json")),
    backend = new Backend(config, state, { fetcher, clock }),
    releaseNotes = new ReleaseNotes(config, state, backend),
    home = new HomeBridge(backend, state, runner),
    wifi = new Wifi(config, runner, fetcher),
    brightness = new Brightness(runner),
    rotation = new Rotation(config, runner),
    updater = new Updater(config, state, fetcher),
    provisioning = new Provisioning(config, wifi, { runner, clock, paired: !!state.value.paired }),
    controller = new Controller(config, state, backend, {
      wifi,
      brightness,
      rotation,
      updater,
      provisioning,
      runner,
      clock,
    }),
    localOrigins = () => [
      `http://localhost:${config.port}`,
      `http://127.0.0.1:${config.port}`,
    ],
    cookie = "hommik_local";
  let writeWindow = 0,
    writeCount = 0;
  await releaseNotes.initialize();
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    try {
      const origins = localOrigins(),
        hosts = origins.map((o) => new URL(o).host);
      if (
        !hosts.includes(req.headers.host) ||
        (req.headers.origin && !origins.includes(req.headers.origin)) ||
        req.headers["sec-fetch-site"] === "cross-site"
      )
        throw Object.assign(new Error("Local origin required"), {
          status: 403,
        });
      const url = new URL(req.url, origins[0]),
        route = decodeURIComponent(url.pathname),
        cookies = Object.fromEntries(
          (req.headers.cookie ?? "").split(";").map((s) => s.trim().split("=")),
        );
      const authorized =
        equal(req.headers.authorization, "Bearer " + config.localToken) ||
        equal(cookies[cookie], config.localToken);
      if (route.startsWith("/local/") || route.startsWith("/api/")) {
        if (!authorized)
          throw Object.assign(
            new Error("Local device authentication required"),
            { status: 401 },
          );
      }
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        if (clock() - writeWindow >= 60000) {
          writeWindow = clock();
          writeCount = 0;
        }
        if (++writeCount > 120)
          throw Object.assign(new Error("Too many local writes"), {
            status: 429,
          });
      }
      if (route === "/local/status" && req.method === "GET")
        return json(res, 200, {
          ...backend.status(await updater.status()),
          timeSynced: controller.timeSynced,
          clockOffsetMs: controller.clockOffsetMs,
        });
      if (route === "/local/setup/state" && req.method === "GET")
        return json(res, 200, provisioning.snapshot);
      if (route === "/local/setup/events" && req.method === "GET")
        return provisioning.events(res);
      if (route === "/local/release-notes" && req.method === "GET")
        return json(res, 200, await releaseNotes.read());
      if (
        /^\/local\/release-notes\/[A-Za-z0-9_-]{1,100}\/seen$/.test(route) &&
        req.method === "POST"
      ) {
        const input = await body(req);
        if (
          !input ||
          typeof input !== "object" ||
          Array.isArray(input) ||
          Object.keys(input).length
        )
          throw Object.assign(new Error("An empty object is required."), {
            status: 400,
            code: "VALIDATION_ERROR",
          });
        const header = req.headers["x-hommik-generation"];
        await releaseNotes.acknowledge(
          route.split("/")[3],
          Array.isArray(header) ? NaN : Number(header),
        );
        res.writeHead(204);
        return res.end();
      }
      if (route === "/local/wifi/scan" && req.method === "GET")
        return json(res, 200, await wifi.scan());
      if (route === "/local/wifi/status" && req.method === "GET")
        return json(res, 200, await wifi.status());
      if (route === "/local/wifi/connect" && req.method === "POST") {
        const input = await body(req);
        return json(res, 200, await wifi.connect(input.ssid, input.password));
      }
      if (
        /^\/local\/wifi\/networks\/[^/]+$/.test(route) &&
        req.method === "DELETE"
      ) {
        await wifi.forget(route.split("/").at(-1));
        res.writeHead(204);
        return res.end();
      }
      if (route === "/local/brightness" && req.method === "GET")
        return json(res, 200, await brightness.get());
      if (route === "/local/brightness" && req.method === "PUT")
        return json(
          res,
          200,
          await brightness.set((await body(req)).brightness),
        );
      if (route === "/local/rotation" && req.method === "PUT")
        return json(
          res,
          200,
          await rotation.apply((await body(req)).rotationDegrees),
        );
      if (route === "/local/device-info" && req.method === "GET")
        return json(res, 200, await deviceInfo(config, runner));
      if (route === "/local/reboot" && req.method === "POST") {
        json(res, 202, { accepted: true });
        setTimeout(() => {
          void runner("sudo", ["-n", "/usr/bin/systemctl", "reboot"]).catch(
            () => {},
          );
        }, 100);
        return;
      }
      if (route === "/local/factory-reset/challenge" && req.method === "POST")
        return json(res, 200, controller.challenge());
      if (route === "/local/factory-reset" && req.method === "POST")
        return json(res, 202, await controller.reset(await body(req)));
      if (route === "/local/heartbeat" && req.method === "POST")
        return json(res, 200, controller.ui(await body(req)));
      if (route === "/local/update/check" && req.method === "POST")
        return json(
          res,
          200,
          await updater.check((...args) => backend.json(...args)),
        );
      if (route === "/local/update/install" && req.method === "POST") {
        const input = await body(req);
        if (!updater.release || input.releaseId !== updater.release.id)
          throw Object.assign(
            new Error("Select an available server release first"),
            { status: 400 },
          );
        json(res, 202, { accepted: true });
        void updater
          .install(input.releaseId)
          .catch(() => state.update({ update: { status: "failed" } }));
        return;
      }
      if (route === "/local/update/healthy" && req.method === "POST")
        return json(res, 200, await updater.healthy((await body(req)).version));
      if (route.startsWith("/api/v1/")) {
        const id = state.value.deviceId;
        if (!id)
          throw Object.assign(new Error("Device is waiting for registration"), {
            status: 503,
          });
        const pathIn = route.slice("/api/v1".length),
          permitted =
            (pathIn === "/capabilities" && req.method === "GET") ||
            (pathIn === "/client-errors" && req.method === "POST") ||
            (pathIn === "/img/info" && req.method === "GET") ||
            (pathIn === "/img" && req.method === "GET") ||
            (req.method === "GET" && /^\/display\/(?:map\/[A-Za-z0-9:_-]{1,160}|image\/[a-f0-9]{64}\/(?:720x1280|1080x1920|1280x800|1920x1080)\.(?:webp|avif))$/.test(pathIn)) ||
            (pathIn === "/devices/" + id + "/images" && req.method === "GET") ||
            (pathIn.startsWith("/devices/" + id + "/images/") &&
              /^\/devices\/[^/]+\/images\/[A-Za-z0-9_-]+\/url$/.test(pathIn) &&
              req.method === "POST") ||
            (pathIn === "/devices/pairing-code" && req.method === "POST") ||
            (pathIn === "/devices/" + id + "/translations" &&
              req.method === "POST") ||
            (pathIn === "/devices/" + id + "/narration" &&
              req.method === "POST") ||
            (pathIn === "/devices/" + id + "/coverage" &&
              req.method === "POST") ||
            (pathIn === "/devices/" + id + "/story-summary" &&
              req.method === "POST") ||
            (pathIn === "/devices/" + id + "/now-showing" && req.method === "POST") ||
            (pathIn === "/devices/" + id + "/remote-qr" && req.method === "GET") ||
            (pathIn.startsWith("/devices/" + id + "/") &&
              /\/(?:status|feed|display-settings|heartbeat|events|broadcasts|feature-flags|feedback|analytics-settings|analytics\/events|experiments(?:\/[^/]+\/events)?|actions(?:\/[^/]+\/ack)?|update|home|home\/actions|household|household\/actions|agenda|automations\/[^/]+\/override)$/.test(
                pathIn,
              )) ||
            (req.method === "GET" &&
              /^\/(time|screen|weather|electricity(?:\/window)?|markets|currency|nameday|calendar\/today|layers(?:\/[a-z-]+)?|presets|media\/[a-f0-9]{64}\.webp|narration\/audio\/[a-f0-9]{64}|stream)$/.test(
                pathIn,
              ));
        if (!permitted)
          throw Object.assign(
            new Error("Endpoint is outside the local device scope"),
            { status: 403 },
          );
        if (
          pathIn === "/capabilities" &&
          url.searchParams.getAll("deviceId").some((value) => value !== id)
        )
          return json(res, 403, {
            error: {
              code: "DEVICE_SCOPE_FORBIDDEN",
              message: "Endpoint is outside the local device scope",
            },
          });
        if (pathIn === "/stream" && req.method === "GET") {
          const cursor = Number(
              req.headers["last-event-id"] ??
                url.searchParams.get("lastEventId") ??
                Infinity,
            ),
            replay = await backend.replayFrames(cursor);
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
          });
          res.write(": local device stream\n\n");
          const send = (frame) => {
            if (!backend.frameVisible(frame)) return;
            if (res.writableLength > 262144) {
              res.end();
              return;
            }
            res.write(
              `${frame.id ? "id: " + frame.id + "\n" : ""}event: ${frame.event}\ndata: ${JSON.stringify(frame.data)}\n\n`,
            );
          };
          for (const frame of replay) send(frame);
          backend.on("frame", send);
          const pulse = setInterval(() => res.write(": heartbeat\n\n"), 25000);
          res.once("close", () => {
            clearInterval(pulse);
            backend.off("frame", send);
          });
          return;
        }
        if (pathIn.startsWith("/narration/audio/") && req.method === "GET") {
          const audio = await backend.narrationAudio(route);
          if (!audio.bytes) return json(res, audio.status, audio.body);
          res.writeHead(200, {
            "Content-Type": "audio/wav",
            "Content-Length": audio.bytes.length,
            "Cache-Control": "no-store",
            ...(audio.stale ? { "X-Hommik-Stale": "true" } : {}),
          });
          return res.end(audio.bytes);
        }
        if ((pathIn === "/img" || pathIn.startsWith("/display/")) && req.method === "GET") {
          const image = await backend.imageBytes(
            route + url.search,
            req.headers.accept,
          );
          if (!image.bytes) return json(res, image.status, image.body);
          res.writeHead(200, {
            "Content-Type": image.contentType,
            "Content-Length": image.bytes.length,
            "Cache-Control": "private, no-store",
            ...(image.stale ? { "X-Hommik-Stale": "true" } : {}),
          });
          return res.end(image.bytes);
        }
        const image = /^\/media\/([a-f0-9]{64})\.webp$/.exec(pathIn);
        if (image) {
          let buffer = await backend.cache.image(image[1]);
          if (!buffer) {
            await backend.prefetchImage(image[1]);
            buffer = await backend.cache.image(image[1]);
          }
          if (!buffer)
            throw Object.assign(new Error("Image unavailable"), {
              status: 404,
            });
          res.writeHead(200, {
            "Content-Type": "image/webp",
            "Cache-Control": "no-store",
            ...(!backend.online
              ? {
                  "X-Hommik-Offline": "true",
                  "X-Data-As-Of": backend.lastDataAt ?? "",
                }
              : {}),
          });
          return res.end(buffer);
        }
        const requestBody = ["GET", "HEAD"].includes(req.method)
          ? undefined
          : await body(req);
        if (
          pathIn === "/client-errors" &&
          requestBody?.deviceId !== undefined &&
          requestBody.deviceId !== id
        )
          return json(res, 403, {
            error: {
              code: "DEVICE_SCOPE_FORBIDDEN",
              message: "The report cannot claim another display.",
            },
          });
        if (
          req.method === "POST" &&
          (pathIn === "/client-errors" ||
            pathIn.endsWith("/feedback") ||
            pathIn.endsWith("/translations") ||
            pathIn.endsWith("/narration") ||
            pathIn.endsWith("/coverage") ||
            pathIn.endsWith("/story-summary") ||
            /\/images\/[^/]+\/url$/.test(pathIn) ||
            pathIn.endsWith("/analytics/events") ||
            /\/experiments\/[^/]+\/events$/.test(pathIn))
        ) {
          const value = req.headers["x-hommik-generation"],
            generation = Number(value);
          if (
            Array.isArray(value) ||
            value === undefined ||
            value === "" ||
            !Number.isSafeInteger(generation) ||
            generation < (pathIn === "/client-errors" ? 0 : 1)
          )
            return json(res, 400, {
              error: {
                code: "VALIDATION_ERROR",
                message: "A valid display generation is required.",
              },
            });
          if (generation !== state.value.generation)
            return json(res, 409, {
              error: {
                code: "OWNERSHIP_CHANGED",
                message: "Display ownership changed; discard this report.",
              },
            });
        }
        const canonicalMedia = "application/vnd.hommik.v2+json",
          acceptsCanonical =
            typeof req.headers.accept === "string" &&
            req.headers.accept.toLowerCase().includes(canonicalMedia),
          canonicalBody =
            typeof req.headers["content-type"] === "string" &&
            req.headers["content-type"].split(";")[0].trim().toLowerCase() ===
              canonicalMedia,
          presentation =
            acceptsCanonical || canonicalBody || pathIn === "/capabilities";
        const response = await backend.request(route + url.search, {
          method: req.method,
          body: requestBody,
          ...(acceptsCanonical ? { accept: req.headers.accept } : {}),
          ...(canonicalBody ? { contentType: canonicalMedia } : {}),
          ...(presentation && typeof req.headers["accept-language"] === "string"
            ? { language: req.headers["accept-language"].slice(0, 1000) }
            : {}),
        });
        if (pathIn.endsWith("/events") && response.status === 202) {
          const feed = await backend.cache.get(`/api/v1/devices/${id}/feed`);
          const shown = requestBody?.events?.findLast(
            (event) => event.type === "scene.shown",
          );
          if (
            feed &&
            shown &&
            feed.body.scenes.some((scene) => scene.id === shown.sceneId)
          ) {
            await state.update({ currentScene: shown.sceneId });
            void backend.json(`/api/v1/devices/${id}/now-showing`, {
              method: "POST",
              body: { sceneId: shown.sceneId },
            }).catch(() => {});
          }
        }
        return json(res, response.status, response.body, response.headers);
      }
      if (req.method !== "GET")
        throw Object.assign(new Error("Route not found"), { status: 404 });
      if (route === "/" || route === "/ekraan")
        res.setHeader(
          "Set-Cookie",
          `${cookie}=${config.localToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`,
        );
      const candidate = path.resolve(
          config.frontendDir,
          route === "/" || route === "/ekraan" ? "index.html" : "." + route,
        ),
        root = path.resolve(config.frontendDir);
      if (!candidate.startsWith(root + path.sep))
        throw Object.assign(new Error("Route not found"), { status: 404 });
      let actual;
      try {
        actual = await realpath(candidate);
      } catch {
        throw Object.assign(new Error("Frontend build is not installed"), {
          status: 503,
        });
      }
      if (!actual.startsWith((await realpath(root)) + path.sep))
        throw Object.assign(new Error("Unsafe asset"), { status: 403 });
      if ((await stat(actual)).size > 20000000)
        throw new Error("Asset too large");
      res.writeHead(200, {
        "Content-Type":
          mime[path.extname(actual)] ?? "application/octet-stream",
        "Cache-Control":
          path.extname(actual) === ".html"
            ? "no-cache"
            : "public, max-age=86400",
      });
      res.end(await readFile(actual));
    } catch (error) {
      if (!res.headersSent)
        json(res, error.status ?? 500, {
          error: {
            code:
              error.status === 401
                ? "LOCAL_UNAUTHORIZED"
                : error.status === 403
                  ? "LOCAL_FORBIDDEN"
                  : "LOCAL_REQUEST_FAILED",
            message:
              error.status && error.status < 500
                ? error.message
                : "The local device service could not complete this request.",
          },
        });
      else res.end();
    }
  });
  let tick, refresh, notify, homeTimer;
  if (background) {
    void backend.stream();
    void controller.tick();
    tick = setInterval(() => void controller.tick(), 15000);
    homeTimer = setInterval(() => void home.tick(), 5000);
    refresh = setInterval(
      () => void controller.refresh().catch(() => {}),
      300000,
    );
    if (process.env.NOTIFY_SOCKET) {
      server.once("listening", () => {
        void runner("systemd-notify", [
          "--ready",
          "--status=Hommik local agent ready",
        ]).catch(() => server.close());
      });
      notify = setInterval(() => {
        void runner("systemd-notify", ["WATCHDOG=1"]).catch(() => {});
      }, 15000);
    }
  }
  return {
    server,
    state,
    backend,
    controller,
    provisioning,
    wifi,
    brightness,
    rotation,
    updater,
    async close() {
      clearInterval(tick);
      clearInterval(refresh);
      clearInterval(notify);
      clearInterval(homeTimer);
      home.stop();
      backend.stop();
      await controller.endRotationTrial().catch(() => {});
      await provisioning.close();
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
      await state.pending;
    },
  };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const config = await loadConfig(),
    agent = await createAgent(config);
  agent.server.listen(config.port, config.host);
  for (const event of ["SIGINT", "SIGTERM"])
    process.on(event, () => {
      void agent.close().then(() => process.exit(0));
    });
}
