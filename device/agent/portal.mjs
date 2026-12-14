import { readJsonBody, sendJson } from "./http.mjs";
import { validCredentials } from "./wifi.mjs";

const page = `<!doctype html>
<html lang="et">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hommik · Wi-Fi</title>
<h1>Hommiku Wi-Fi seadistus</h1>
<form id="wifi">
  <p><label>Võrk <select id="networks"><option value="">Vali võrk</option></select></label>
  <button type="button" id="refresh">Värskenda</button></p>
  <p><label><input id="hidden" type="checkbox"> Varjatud võrk</label></p>
  <p><label>Võrgu nimi <input id="ssid" maxlength="32" required readonly></label></p>
  <p><label>Wi-Fi parool <input id="password" type="password" maxlength="64" autocomplete="new-password"></label></p>
  <button type="submit">Ühenda</button>
</form>
<p id="status" role="status"></p>
<script src="/portal/app.js" defer></script>
</html>`;

function portalScript() {
  const field = (id) => document.getElementById(id);
  const status = (message) => { field("status").textContent = message; };
  const errors = {
    WRONG_PASSWORD: "Wi-Fi parool on vale.",
    NO_DHCP: "Võrk ei andnud ekraanile IP-aadressi.",
    NO_INTERNET: "Selle võrgu kaudu ei pääse internetti.",
    UNSUPPORTED_SECURITY: "Selle võrgu turvarežiimi ei toetata.",
    CONNECTION_FAILED: "Võrguga ühendamine ebaõnnestus.",
  };
  const retryMessage = "Kui ühendamine ebaõnnestub, ühendu uuesti Hommiku Wi-Fi-ga.";
  async function load(refresh = false) {
    try {
      const response = await fetch("/portal/networks" + (refresh ? "?refresh=1" : ""));
      if (!response.ok) throw new Error();
      const { networks, refreshing, error } = await response.json();
      const select = field("networks");
      const previous = select.value;
      select.replaceChildren(new Option("Vali võrk", ""));
      for (const network of networks) {
        const option = new Option(network.ssid + " (" + network.signal + "%)", network.ssid);
        option.disabled = network.security === "unsupported";
        select.add(option);
      }
      if (previous && [...select.options].some((option) => option.value === previous))
        select.value = previous;
      if (error) status(errors[error]);
      if (refreshing) setTimeout(load, 1500);
    } catch {
      status(retryMessage);
    }
  }
  field("networks").onchange = () => {
    field("hidden").checked = false;
    field("ssid").readOnly = true;
    field("ssid").value = field("networks").value;
  };
  field("hidden").onchange = (event) => {
    field("ssid").readOnly = !event.target.checked;
    field("ssid").value = event.target.checked ? "" : field("networks").value;
  };
  field("refresh").onclick = () => load(true);
  field("wifi").onsubmit = async (event) => {
    event.preventDefault();
    const body = JSON.stringify({
      ssid: field("ssid").value,
      password: field("password").value,
      hidden: field("hidden").checked,
    });
    field("password").value = "";
    try {
      const response = await fetch("/portal/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (response.status === 202) status("Ekraan ühendub võrguga. " + retryMessage);
      else {
        const result = await response.json();
        status(errors[result.error?.code] ?? "Kontrolli võrgu nime ja parooli.");
      }
    } catch {
      status(retryMessage);
    }
  };
  void load();
}

const script = `(${portalScript.toString()})();`;
const failure = (res, status, code, message) => sendJson(res, status, {
  error: { code, message },
});

export async function servePortal(req, res, provisioning, origin, listenOrigin) {
  const { pathname, searchParams } = new URL(req.url, origin);
  const origins = [origin, listenOrigin];
  const sameHost = origins.some((value) => new URL(value).host === req.headers.host);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy",
    "default-src 'none'; script-src 'self'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'");
  if (req.method === "GET" && pathname === "/captive-portal") {
    return sendJson(res, 200, { captive: true, "user-portal-url": origin + "/" }, {
      "Content-Type": "application/captive+json",
    });
  }
  if (req.method === "GET" && !pathname.startsWith("/portal/")) {
    if (!sameHost || pathname !== "/") {
      res.writeHead(302, { Location: origin + "/" });
      return res.end();
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(page);
  }
  if (!sameHost || (req.headers.origin && !origins.includes(req.headers.origin)) ||
      req.headers["sec-fetch-site"] === "cross-site")
    return failure(res, 403, "FOREIGN_ORIGIN", "Use the local setup page.");
  if (req.method === "GET" && pathname === "/portal/app.js") {
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" });
    return res.end(script);
  }
  if (req.method === "GET" && pathname === "/portal/networks") {
    provisioning.touch();
    if (searchParams.get("refresh") === "1") provisioning.rescan();
    return sendJson(res, 200, provisioning.networkList());
  }
  if (req.method !== "POST" || pathname !== "/portal/connect")
    return failure(res, 404, "NOT_FOUND", "Route not found.");
  if (!provisioning.allowAttempt(req.socket.remoteAddress))
    return failure(res, 429, "RATE_LIMITED", "Too many connection attempts.");
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""))
    return failure(res, 400, "INVALID_WIFI_CREDENTIALS", "A JSON request is required.");
  let input;
  try {
    input = await readJsonBody(req, 2048);
  } catch (error) {
    return failure(res, error.status ?? 400, "INVALID_WIFI_CREDENTIALS", "Invalid request.");
  }
  if (!validCredentials(input.ssid, input.password) ||
      Object.keys(input).some((key) => !["ssid", "password", "hidden"].includes(key)) ||
      (input.hidden !== undefined && typeof input.hidden !== "boolean"))
    return failure(res, 400, "INVALID_WIFI_CREDENTIALS", "Enter a valid network name and password.");
  if (provisioning.connecting)
    return failure(res, 409, "CONNECTION_IN_PROGRESS", "A connection attempt is already active.");
  const security = provisioning.networks.find(({ ssid }) => ssid === input.ssid)?.security;
  if (security === "unsupported")
    return failure(res, 400, "UNSUPPORTED_SECURITY", "This Wi-Fi security mode is unsupported.");
  if (security && security !== "open" && !input.password)
    return failure(res, 400, "WRONG_PASSWORD", "A Wi-Fi password is required.");
  provisioning.beginConnection();
  res.once("finish", () => provisioning.connect(input, security));
  sendJson(res, 202, { state: "connecting" });
}
