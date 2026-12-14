import { writeFile } from "node:fs/promises";
import path from "node:path";
import { rotationConfig } from "../agent/rotation.mjs";
const dir = process.argv[2],
  config = rotationConfig(0);
await writeFile(path.join(dir, "rc.xml"), config.rc);
await writeFile(path.join(dir, "rotation.sh"), config.autostart, {
  mode: 0o755,
});
