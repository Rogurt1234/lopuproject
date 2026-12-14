import http from "node:http";
import https from "node:https";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { createHash, randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
const lan = new BlockList();
lan.addSubnet("10.0.0.0", 8);
lan.addSubnet("172.16.0.0", 12);
lan.addSubnet("192.168.0.0", 16);
export const privateHomeAddress = (value) =>
  isIP(value) === 4
    ? lan.check(value, "ipv4")
    : isIP(value) === 6 && /^f[cd][a-f0-9]{2}:/i.test(value);
const fail = (code) => Object.assign(new Error(code), { code });
export async function lanDestination(value, kind, resolver = lookup) {
  const url = new URL(value),
    host = url.hostname.replace(/^\[|\]$/g, ""),
    port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.endsWith("/") ||
    ![80, 443, ...(kind === "homeassistant" ? [8123] : [])].includes(port)
  )
    throw fail("HOME_LAN_URL_REQUIRED");
  if (kind === "shelly" && url.pathname !== "/")
    throw fail("HOME_LAN_URL_REQUIRED");
  let timer;
  const addresses = await Promise.race([
    isIP(host)
      ? Promise.resolve([{ address: host, family: isIP(host) }])
      : resolver(host, { all: true, verbatim: true }),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(fail("HOME_DNS_TIMEOUT")), 3000);
    }),
  ]).finally(() => clearTimeout(timer));
  if (
    !addresses.length ||
    addresses.some((a) => !privateHomeAddress(a.address))
  )
    throw fail("HOME_LAN_URL_REQUIRED");
  return { url, address: addresses[0] };
}
export async function lanJson(
  destination,
  path,
  { body, headers = {}, signal } = {},
) {
  const url = new URL(path, destination.url),
    payload = body === undefined ? undefined : JSON.stringify(body);
  if (url.origin !== destination.url.origin)
    throw fail("HOME_LAN_URL_REQUIRED");
  return new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).request(
      url,
      {
        method: payload === undefined ? "GET" : "POST",
        signal,
        timeout: 7000,
        agent: false,
        lookup: (_host, options, callback) =>
          options.all
            ? callback(null, [destination.address])
            : callback(
                null,
                destination.address.address,
                destination.address.family,
              ),
        headers: {
          Accept: "application/json",
          ...headers,
          ...(payload === undefined
            ? {}
            : {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              }),
        },
      },
      (res) => {
        let size = 0;
        const chunks = [];
        res.on("data", (chunk) => {
          size += chunk.length;
          if (size > 2000000) {
            res.destroy();
            reject(fail("HOME_RESPONSE_TOO_LARGE"));
          } else chunks.push(chunk);
        });
        res.on("error", () => reject(fail("HOME_PROVIDER_UNAVAILABLE")));
        res.on("end", () => {
          let data = null;
          try {
            data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch {
            if (res.statusCode >= 200 && res.statusCode < 300)
              return reject(fail("HOME_RESPONSE_INVALID"));
          }
          resolve({ status: res.statusCode, headers: res.headers, data });
        });
      },
    );
    req.once("timeout", () => req.destroy(fail("HOME_PROVIDER_TIMEOUT")));
    req.once("error", () => reject(fail("HOME_PROVIDER_UNAVAILABLE")));
    req.end(payload);
  });
}
const sha = (value) => createHash("sha256").update(value).digest("hex");
export function digestHeader(
  challenge,
  password,
  method,
  path,
  cnonce = randomBytes(16).toString("hex"),
) {
  if (typeof challenge !== "string" || !/^Digest /i.test(challenge))
    throw fail("HOME_AUTH_REJECTED");
  const fields = Object.fromEntries(
    [...challenge.matchAll(/([a-z0-9_]+)=(?:"([^"\r\n]*)"|([^,\s]+))/gi)].map(
      (m) => [m[1].toLowerCase(), m[2] ?? m[3]],
    ),
  );
  if (
    fields.algorithm?.toUpperCase() !== "SHA-256" ||
    !fields.realm ||
    !fields.nonce ||
    !fields.qop
      ?.split(",")
      .map((s) => s.trim())
      .includes("auth")
  )
    throw fail("HOME_AUTH_REJECTED");
  const nonceCount = "00000001",
    response = sha(
      [
        sha("admin:" + fields.realm + ":" + password),
        fields.nonce,
        nonceCount,
        cnonce,
        "auth",
        sha(method + ":" + path),
      ].join(":"),
    );
  const quote = (value) => '"' + value.replace(/["\\]/g, "\\$&") + '"';
  return (
    "Digest " +
    Object.entries({
      username: "admin",
      realm: fields.realm,
      nonce: fields.nonce,
      uri: path,
      algorithm: "SHA-256",
      response,
      qop: "auth",
      nc: nonceCount,
      cnonce,
    })
      .map(
        ([key, value]) =>
          key +
          "=" +
          (["algorithm", "qop", "nc"].includes(key) ? value : quote(value)),
      )
      .join(", ")
  );
}
const stateAttributes = [
  "friendly_name",
  "unit_of_measurement",
  "device_class",
  "temperature_unit",
  "current_temperature",
  "temperature",
  "min_temp",
  "max_temp",
  "current_humidity",
];
function safeStates(rows, preferred) {
  if (!Array.isArray(rows) || rows.length > 10000)
    throw fail("HOME_RESPONSE_INVALID");
  const filtered = rows
    .filter(
      (v) =>
        typeof v?.entity_id === "string" &&
        /^(light|switch|climate|sensor)\.[a-z0-9_]+$/.test(v.entity_id) &&
        typeof v.state === "string",
    )
    .sort(
      (a, b) =>
        Number(preferred.includes(b.entity_id)) -
        Number(preferred.includes(a.entity_id)),
    );
  const states = filtered.slice(0, 100).map((row) => ({
    entity_id: row.entity_id.slice(0, 150),
    state: row.state.slice(0, 100),
    attributes: Object.fromEntries(
      Object.entries(row.attributes ?? {})
        .filter(
          ([key, value]) =>
            stateAttributes.includes(key) &&
            (value === null ||
              ["string", "number", "boolean"].includes(typeof value)),
        )
        .map(([key, value]) => [
          key,
          typeof value === "string" ? value.slice(0, 200) : value,
        ]),
    ),
  }));
  while (states.length && Buffer.byteLength(JSON.stringify(states)) > 50000)
    states.pop();
  return { states, truncated: filtered.length > states.length };
}
export async function executeLanHome(
  command,
  {
    runner,
    resolver = lookup,
    requester = lanJson,
    signal = AbortSignal.timeout(45000),
    elapsedSinceClaimMs,
  } = {},
) {
  const started = performance.now(),
    elapsed = elapsedSinceClaimMs ?? (() => performance.now() - started);
  if (command.kind === "discover") {
    const raw = await runner(
        "avahi-browse",
        ["--resolve", "--parsable", "--terminate", "_shelly._tcp"],
        { timeoutMs: 15000 },
      ),
      devices = [];
    for (const line of raw.split("\n")) {
      const parts = line.split(";");
      if (parts[0] !== "=" || !privateHomeAddress(parts[7])) continue;
      const port = Number(parts[8]);
      if (![80, 443].includes(port)) continue;
      const txt = parts.slice(9).join(";"),
        model = /"app=([^";]+)"/.exec(txt)?.[1] ?? null,
        gen = Number(/"gen=(\d+)"/.exec(txt)?.[1]) || null,
        address = parts[7].includes(":") ? "[" + parts[7] + "]" : parts[7],
        url = (port === 443 ? "https" : "http") + "://" + address + "/";
      if (!devices.some((d) => d.url === url))
        devices.push({
          name: parts[3].slice(0, 100),
          url,
          model,
          mac: /"mac=([^";]+)"/.exec(txt)?.[1] ?? null,
          gen,
        });
      if (devices.length >= 50) break;
    }
    return { kind: "discovery", devices };
  }
  const destination = await lanDestination(command.url, command.kind, resolver),
    serverTime = Date.parse(command.serverTime);
  const remaining = () =>
    Math.min(
      command.maxRuntimeSeconds ?? Infinity,
      Math.floor(
        (Date.parse(command.expiresAt) - serverTime - elapsed()) / 1000,
      ),
    );
  async function json(path, body) {
    const headers =
      command.kind === "homeassistant"
        ? { Authorization: "Bearer " + command.secret }
        : {};
    let response = await requester(destination, path, {
      body,
      headers,
      signal,
    });
    if (
      response.status === 401 &&
      command.kind === "shelly" &&
      command.secret !== null
    )
      response = await requester(destination, path, {
        body,
        headers: {
          Authorization: digestHeader(
            response.headers["www-authenticate"],
            command.secret,
            body === undefined ? "GET" : "POST",
            new URL(path, destination.url).pathname,
          ),
        },
        signal,
      });
    if (response.status < 200 || response.status >= 300)
      throw fail(
        [401, 403].includes(response.status)
          ? "HOME_AUTH_REJECTED"
          : "HOME_PROVIDER_UNAVAILABLE",
      );
    return response.data;
  }
  if (command.kind === "shelly") {
    if (command.operation === "switch") {
      if (
        !/^switch:\d{1,2}$/.test(command.entityId) ||
        typeof command.on !== "boolean"
      )
        throw fail("HOME_ENTITY_INVALID");
      const seconds = remaining();
      if (command.on && seconds <= 0) throw fail("HOME_ACTION_EXPIRED");
      await json("rpc", {
        id: 1,
        method: "Switch.Set",
        params: {
          id: Number(command.entityId.split(":")[1]),
          on: command.on,
          ...(command.on && command.maxRuntimeSeconds !== null
            ? { toggle_after: seconds }
            : {}),
        },
      });
    }
    const status = await json("rpc/Shelly.GetStatus");
    if (
      command.operation === "switch" &&
      status?.[command.entityId]?.output !== command.on
    )
      throw fail("HOME_STATE_UNCONFIRMED");
    return { kind: "shelly", status };
  }
  if (command.kind !== "homeassistant" || !command.secret)
    throw fail("HOME_TRANSPORT_INVALID");
  const [rows, config, services] = await Promise.all([
    json("api/states"),
    json("api/config"),
    json("api/services"),
  ]);
  const temperatureUnit = config?.unit_system?.temperature;
  if (typeof temperatureUnit !== "string" || !Array.isArray(services))
    throw fail("HOME_RESPONSE_INVALID");
  const helper = rows.some(
      (row) =>
        row.entity_id === "input_text.hommik_controlled_loads" &&
        !["unknown", "unavailable"].includes(row.state),
    ),
    automationReady = Boolean(
      services.find((s) => s.domain === "script")?.services
        ?.hommik_safe_switch && helper,
    );
  if (command.operation === "refresh")
    return {
      kind: "ha",
      ...safeStates(rows, command.preferred),
      temperatureUnit,
      automationReady,
    };
  if (!/^(light|switch|climate)\.[a-z0-9_]+$/.test(command.entityId))
    throw fail("HOME_ENTITY_INVALID");
  const entity = rows.find((row) => row.entity_id === command.entityId),
    domain = command.entityId.split(".")[0];
  if (!entity || ["unknown", "unavailable"].includes(entity.state))
    throw fail("HOME_STATE_UNAVAILABLE");
  if (command.operation === "temperature") {
    const unit = entity.attributes?.temperature_unit ?? temperatureUnit,
      temp = command.temperatureC,
      toC = (v) => (unit === "°F" ? ((v - 32) * 5) / 9 : v);
    if (
      domain !== "climate" ||
      !["°C", "°F"].includes(unit) ||
      typeof temp !== "number" ||
      temp < 5 ||
      temp > 35 ||
      (typeof entity.attributes?.min_temp === "number" &&
        temp < toC(entity.attributes.min_temp)) ||
      (typeof entity.attributes?.max_temp === "number" &&
        temp > toC(entity.attributes.max_temp))
    )
      throw fail("HOME_TEMPERATURE_RANGE");
    await json("api/services/climate/set_temperature", {
      entity_id: command.entityId,
      temperature: unit === "°F" ? (temp * 9) / 5 + 32 : temp,
    });
  } else {
    const seconds = remaining();
    if (command.on && seconds <= 0) throw fail("HOME_ACTION_EXPIRED");
    if (command.on && command.maxRuntimeSeconds !== null && !automationReady)
      throw fail("HOME_FAILSAFE_REQUIRED");
    if (
      automationReady &&
      domain === "switch" &&
      (command.maxRuntimeSeconds !== null || !command.on)
    )
      await json("api/services/script/turn_on", {
        entity_id: "script.hommik_safe_switch",
        variables: {
          load_entity: command.entityId,
          on: command.on,
          max_runtime_seconds: command.on ? seconds : 0,
          run_token: sha(command.id).slice(0, 8),
        },
      });
    else
      await json(
        "api/services/" + domain + "/" + (command.on ? "turn_on" : "turn_off"),
        { entity_id: command.entityId },
      );
  }
  for (let i = 0; i < 8; i++) {
    const current = await json(
        "api/states/" + encodeURIComponent(command.entityId),
      ),
      unit = current.attributes?.temperature_unit ?? temperatureUnit,
      target = current.attributes?.temperature,
      targetC = unit === "°F" ? ((target - 32) * 5) / 9 : target;
    if (
      command.operation === "temperature"
        ? typeof targetC === "number" &&
          Math.abs(targetC - command.temperatureC) < 0.1
        : current.state === (command.on ? "on" : "off")
    )
      return {
        kind: "ha",
        ...safeStates([current], []),
        temperatureUnit,
        automationReady,
      };
    await delay(250, undefined, { signal });
  }
  throw fail("HOME_STATE_UNCONFIRMED");
}
