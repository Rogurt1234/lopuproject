import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { responseJson } from "./http.mjs";

const readSystem = (file) => readFile(file, "utf8")
  .then((text) => text.replace(/\0/g, "").trim(), () => "");

export async function setupMetadata(config, runner) {
  const [hardwareBootId, model, outputs] = await Promise.all([
    readSystem("/proc/sys/kernel/random/boot_id"),
    readSystem("/proc/device-tree/model"),
    runner("wlr-randr", [], { timeoutMs: 2000 }).catch(() => ""),
  ]);
  const blocks = outputs.split(/\n(?=\S)/);
  const active = blocks.find((block) => block.split(/\s/)[0] === config.displayOutput && /\bcurrent\b/.test(block))
    ?? blocks.find((block) => /\bcurrent\b/.test(block));
  const mode = active?.match(/^\s+(\d+)x(\d+) px.*\bcurrent\b/m);
  const physical = active?.match(/Physical size:\s*(\d+)x(\d+) mm/);
  const widthPx = Number(mode?.[1]);
  const heightPx = Number(mode?.[2]);
  const diagonal = physical ? Math.hypot(Number(physical[1]), Number(physical[2])) / 25.4 : 0;
  const sideways = /^\s*Transform:\s*(?:flipped-)?(?:90|270)$/m.test(active ?? "");
  const portrait = sideways ? widthPx > heightPx : heightPx > widthPx;
  return {
    bootId: /^[a-f0-9-]{36}$/.test(hardwareBootId) ? hardwareBootId : randomUUID(),
    ...(model ? { model: model.slice(0, 100) } : {}),
    ...(widthPx >= 240 && heightPx >= 240 && widthPx <= 8192 && heightPx <= 8192 ? {
      screenSize: { widthPx, heightPx, diagonalInch: diagonal >= 2 && diagonal <= 150 ? diagonal : null },
      orientation: portrait ? "portrait" : "landscape",
    } : {}),
  };
}

export async function requestSetup(backend, config, id, token, endpoint, input) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id ?? "") || !/^[a-f0-9]{64}$/.test(token ?? ""))
    throw new Error("Missing device credential");
  const response = await backend.fetch(
    new URL(`/api/v1/devices/${id}/${endpoint}`, config.backendUrl),
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw Object.assign(new Error("Device setup request failed"), { status: response.status });
  }
  return responseJson(response, 4096);
}
