import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { atomicWrite, readJson, writeJson } from "./storage.mjs";
import { run } from "./commands.mjs";
const matrices = {
  0: [1, 0, 0, 0, 1, 0],
  90: [0, -1, 1, 1, 0, 0],
  180: [-1, 0, 1, 0, -1, 1],
  270: [0, 1, 0, -1, 0, 1],
};
const xml = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
export function rotationConfig(rotation, output = "DSI-1", touchDevice = "") {
  if (!Object.hasOwn(matrices, rotation) || !/^[A-Za-z0-9._:-]+$/.test(output))
    throw Object.assign(new Error("Invalid display rotation/output"), {
      status: 400,
    });
  const touchMatrix = matrices[rotation],
    displayTransform = rotation === 0 ? "normal" : String(rotation);
  const shortcuts = [
    "A-F4",
    "A-Tab",
    "C-A-BackSpace",
    "C-A-Delete",
    "W-r",
    "W-e",
    "W-Return",
    "A-space",
    "C-Escape",
    ...Array.from({ length: 12 }, (_, i) => "C-A-F" + (i + 1)),
  ];
  return {
    rotationDegrees: Number(rotation),
    displayTransform,
    touchMatrix,
    rc: `<?xml version="1.0"?>\n<labwc_config>\n<core><decoration>server</decoration><gap>0</gap></core>\n<keyboard>${shortcuts.map((key) => `<keybind key="${key}"><action name="None"/></keybind>`).join("")}</keyboard>\n<mouse><hideCursor>yes</hideCursor><hideCursorDelay>1</hideCursorDelay><context name="Root"><mousebind button="Right" action="Press"><action name="None"/></mousebind></context></mouse>\n<touch deviceName="${xml(touchDevice)}" mapToOutput="${xml(output)}" mouseEmulation="no"/>\n<libinput><device category="${xml(touchDevice || "touch")}"><calibrationMatrix>${touchMatrix.join(" ")}</calibrationMatrix></device><device category="touchpad"><sendEventsMode>no</sendEventsMode></device></libinput>\n<windowRules><windowRule identifier="chromium" serverDecoration="no"></windowRule></windowRules>\n</labwc_config>\n`,
    autostart: `#!/bin/sh\nwlr-randr --output '${output}' --transform '${displayTransform}'\n`,
  };
}
export class Rotation {
  constructor(config, runner = run) {
    this.config = config;
    this.run = runner;
    this.rotation = 0;
  }
  async preview(value) {
    const next = rotationConfig(value, this.config.displayOutput, this.config.touchDevice);
    await this.run("wlr-randr", [
      "--output", this.config.displayOutput, "--transform", next.displayTransform,
    ]);
  }
  async endPreview() {
    await this.preview(this.rotation);
  }
  async apply(value) {
    const next = rotationConfig(
        value,
        this.config.displayOutput,
        this.config.touchDevice,
      ),
      file = path.join(this.config.labwcDir, "rc.xml"),
      previous = await readFile(file, "utf8").catch(
        () =>
          rotationConfig(
            this.rotation,
            this.config.displayOutput,
            this.config.touchDevice,
          ).rc,
      ),
      old = this.rotation;
    await mkdir(this.config.labwcDir, { recursive: true });
    await atomicWrite(file, next.rc, 0o644);
    await atomicWrite(
      path.join(this.config.labwcDir, "rotation.sh"),
      next.autostart,
      0o755,
    );
    try {
      await this.run("wlr-randr", [
        "--output",
        this.config.displayOutput,
        "--transform",
        next.displayTransform,
      ]);
      await this.run("labwc", ["--reconfigure"]);
      this.rotation = Number(value);
      await writeJson(path.join(this.config.dataDir, "rotation.json"), {
        rotationDegrees: this.rotation,
      });
      return {
        rotationDegrees: this.rotation,
        displayTransform: next.displayTransform,
        touchMatrix: next.touchMatrix,
        applied: true,
        rebootRequired: false,
      };
    } catch {
      await atomicWrite(file, previous, 0o644);
      await this.run("wlr-randr", [
        "--output",
        this.config.displayOutput,
        "--transform",
        rotationConfig(old).displayTransform,
      ]).catch(() => {});
      await this.run("labwc", ["--reconfigure"]).catch(() => {});
      await atomicWrite(
        path.join(this.config.labwcDir, "rotation.sh"),
        next.autostart,
        0o755,
      );
      await atomicWrite(
        path.join(this.config.labwcDir, "rc.xml"),
        next.rc,
        0o644,
      );
      await writeJson(path.join(this.config.dataDir, "rotation.json"), {
        rotationDegrees: Number(value),
      });
      return {
        rotationDegrees: Number(value),
        displayTransform: next.displayTransform,
        touchMatrix: next.touchMatrix,
        applied: false,
        rebootRequired: true,
      };
    }
  }
  async restore() {
    const stored = await readJson(
      path.join(this.config.dataDir, "rotation.json"),
    );
    if (stored) return this.apply(stored.rotationDegrees);
    return this.apply(0);
  }
}
