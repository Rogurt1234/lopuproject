import { run } from "./commands.mjs";

export async function systemTimeSynced(runner = run) {
  const timedate = await runner("timedatectl", [
    "show", "--property=NTPSynchronized", "--value",
  ], { timeoutMs: 2000 }).catch(() => "");
  if (timedate.trim() === "yes") return true;
  const chrony = await runner("chronyc", ["-n", "tracking"], { timeoutMs: 2000 }).catch(() => "");
  return /^Leap status\s*:\s*(?:Normal|Insert second|Delete second)\s*$/m.test(chrony) &&
    !/^Reference ID\s*:\s*7F7F0101\b/im.test(chrony);
}

export function measureClockOffset(sentAt, receivedAt, serverTime) {
  const server = Date.parse(serverTime);
  const roundTrip = receivedAt - sentAt;
  if (!Number.isFinite(server) || !(roundTrip >= 0 && roundTrip <= 4000)) return null;
  return Math.round(sentAt + roundTrip / 2 - server);
}
