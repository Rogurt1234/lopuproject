import assert from "node:assert/strict";
import { test } from "node:test";
import { measureClockOffset, systemTimeSynced } from "../agent/clock.mjs";

test("the agent reports synchronization using timedatectl or an external chrony reference", async () => {
  assert.equal(await systemTimeSynced(async (cmd) => {
    assert.equal(cmd, "timedatectl");
    return "yes\n";
  }), true);
  assert.equal(await systemTimeSynced(async (cmd) =>
    cmd === "chronyc" ? "Reference ID : B1CA2555\nLeap status : Normal\n" : "no",
  ), true);
  assert.equal(await systemTimeSynced(async (cmd) =>
    cmd === "chronyc" ? "Reference ID : 7F7F0101\nLeap status : Normal\n" : "no",
  ), false);
});

test("offset is device minus server and unreliable round trips are discarded", () => {
  assert.equal(measureClockOffset(42000, 42200, "1970-01-01T00:00:00.100Z"), 42000);
  assert.equal(measureClockOffset(42000, 42100, "1970-01-01T00:00:43.000Z"), -950);
  assert.equal(measureClockOffset(42000, 49000, "1970-01-01T00:00:44.000Z"), null);
});
