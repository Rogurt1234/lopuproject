import { randomUUID } from "node:crypto";
import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { atomicWrite } from "./storage.mjs";
import { run, splitEscaped } from "./commands.mjs";
import { responseJson } from "./http.mjs";

export function wifiSecurity(value) {
  if (!value || value === "--") return "open";
  if (/802\.1X|EAP|WEP|OWE/i.test(value)) return "unsupported";
  if (/WPA2/.test(value)) return "wpa2-personal";
  if (/WPA3/.test(value)) return "wpa3-personal";
  return "unsupported";
}

export function wifiError(code, status = 502) {
  return Object.assign(new Error("Wi-Fi connection failed"), { code, status });
}

export function validCredentials(ssid, password) {
  return (
    typeof ssid === "string" &&
    ssid.length > 0 &&
    Buffer.byteLength(ssid) <= 32 &&
    !/[\r\n\0]/.test(ssid) &&
    typeof password === "string" &&
    Buffer.byteLength(password) <= 64 &&
    !/[\r\n\0]/.test(password) &&
    (password.length === 0 ||
      /^[0-9a-f]{64}$/i.test(password) ||
      (Buffer.byteLength(password) >= 8 && Buffer.byteLength(password) < 64))
  );
}

export class Wifi {
  constructor(config, runner = run, fetcher = fetch) {
    this.config = config;
    this.run = runner;
    this.fetch = fetcher;
  }
  async scan() {
    try {
      const text = await this.run(
        "nmcli",
        [
          "--terse",
          "--escape",
          "yes",
          "--fields",
          "SSID,SIGNAL,SECURITY,IN-USE",
          "device",
          "wifi",
          "list",
          "ifname",
          this.config.wifiInterface,
          "--rescan",
          "yes",
        ],
        { timeoutMs: 15000 },
      );
      return {
        networks: text
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((line) => {
            const [ssid, signal, security, inUse] = splitEscaped(line);
            return {
              ssid,
              signal: Number(signal) || 0,
              security,
              inUse: inUse === "*",
            };
          }),
        available: true,
      };
    } catch {
      return { networks: [], available: false };
    }
  }
  async status() {
    try {
      const text = await this.run("nmcli", [
          "--terse",
          "--escape",
          "yes",
          "--fields",
          "GENERAL.STATE,GENERAL.CONNECTION,IP4.ADDRESS",
          "device",
          "show",
          this.config.wifiInterface,
        ]),
        lines = text.trim().split("\n").map(splitEscaped),
        value = (k) => lines.find((a) => a[0] === k)?.[1] ?? null,
        connected = /^100\b/.test(value("GENERAL.STATE") ?? ""),
        scan = await this.run("nmcli", [
          "--terse",
          "--escape",
          "yes",
          "--fields",
          "SSID,SIGNAL,IN-USE",
          "device",
          "wifi",
          "list",
          "ifname",
          this.config.wifiInterface,
          "--rescan",
          "no",
        ]).catch(() => ""),
        active = scan
          .split("\n")
          .map(splitEscaped)
          .find((a) => a[2] === "*");
      return {
        connected,
        ssid: connected ? (active?.[0] ?? value("GENERAL.CONNECTION")) : null,
        ip:
          lines
            .find((a) => a[0]?.startsWith("IP4.ADDRESS"))?.[1]
            ?.split("/")[0] ?? null,
        signal: active ? Number(active[1]) : null,
      };
    } catch {
      return { connected: false, ssid: null, ip: null, signal: null };
    }
  }
  async uplink() {
    const text = await this.run("nmcli", [
      "--terse", "--fields", "DEVICE,TYPE,STATE", "device", "status",
    ]).catch(() => "");
    const connected = text.trim().split("\n").map(splitEscaped).filter(
      ([, , state]) => state === "connected",
    );
    if (connected.some(([, type]) => type === "ethernet")) return "ethernet";
    if (connected.some(([name, type]) =>
      name === this.config.wifiInterface && type === "wifi"
    )) return "wifi";
    return "none";
  }

  async failureReason() {
    const output = await this.run("nmcli", [
      "--get-values", "GENERAL.REASON", "device", "show",
      this.config.wifiInterface,
    ]).catch(() => "");
    const reason = Number(/^\s*(\d+)\b/.exec(output)?.[1]);
    if (reason === 7) return "WRONG_PASSWORD";
    if ([5, 6, 15, 16, 17].includes(reason)) return "NO_DHCP";
    return "CONNECTION_FAILED";
  }

  async verifyConnection() {
    const addresses = await this.run("nmcli", [
      "--get-values", "IP4.ADDRESS,IP6.ADDRESS", "device", "show",
      this.config.wifiInterface,
    ]).catch(() => "");
    if (!addresses.trim().split("\n").some((line) => {
      const address = line.replaceAll("\\:", ":").split("/")[0];
      return address && !/^(-|169\.254\.|fe80:|::1$|127\.)/i.test(address);
    })) throw wifiError("NO_DHCP");
    try {
      const response = await this.fetch(new URL("/health", this.config.backendUrl), {
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: { Accept: "application/json" },
      });
      if (![200, 503].includes(response.status)) throw new Error();
      const payload = await responseJson(response, 65536);
      if (typeof payload?.database !== "string") throw new Error();
    } catch {
      throw wifiError("NO_INTERNET");
    }
  }

  async connect(ssid, password, { hidden = false, security, verify = false } = {}) {
    if (!validCredentials(ssid, password))
      throw Object.assign(new Error("Invalid Wi-Fi credentials"), {
        status: 400,
      });
    if (security === "unsupported") throw wifiError("UNSUPPORTED_SECURITY", 400);
    if (security && security !== "open" && !password)
      throw wifiError("WRONG_PASSWORD", 400);
    const uuid = randomUUID(),
      args = [
        "connection",
        "add",
        "type",
        "wifi",
        "ifname",
        this.config.wifiInterface,
        "con-name",
        "Hommik-" + uuid,
        "connection.uuid",
        uuid,
        "ssid",
        ssid,
      ];
    if (hidden) args.push("802-11-wireless.hidden", "yes");
    const secured = password && security !== "open";
    if (secured)
      args.push("wifi-sec.key-mgmt", security === "wpa3-personal" ? "sae" : "wpa-psk", "wifi-sec.psk-flags", "0");
    const secrets = path.join(this.config.dataDir, "secrets", uuid);
    try {
      await this.run("nmcli", args);
      const up = [
        "--wait",
        "30",
        "connection",
        "up",
        "uuid",
        uuid,
        "ifname",
        this.config.wifiInterface,
      ];
      if (secured) {
        await mkdir(path.dirname(secrets), { recursive: true, mode: 0o700 });
        await atomicWrite(
          secrets,
          "802-11-wireless-security.psk:" + password + "\n",
        );
        up.push("passwd-file", secrets);
      }
      await this.run("nmcli", up, { timeoutMs: 35000 });
      if (verify) await this.verifyConnection();
      return { connected: true, ssid };
    } catch (error) {
      const code = error.code ?? (verify ? await this.failureReason() : "CONNECTION_FAILED");
      await this.run("nmcli", ["connection", "delete", "uuid", uuid]).catch(
        () => {},
      );
      throw wifiError(code);
    } finally {
      await unlink(secrets).catch(() => {});
    }
  }
  async forget(id) {
    if (!/^[a-f0-9-]{36}$/.test(id))
      throw Object.assign(new Error("Invalid network UUID"), { status: 400 });
    await this.run("nmcli", ["connection", "delete", "uuid", id]);
  }
  async forgetAll() {
    const text = await this.run("nmcli", [
      "--terse",
      "--escape",
      "yes",
      "--fields",
      "UUID,TYPE",
      "connection",
      "show",
    ]);
    for (const [uuid, type] of text
      .trim()
      .split("\n")
      .filter(Boolean)
      .map(splitEscaped))
      if (type === "802-11-wireless" || type === "wifi")
        await this.forget(uuid);
  }
}
