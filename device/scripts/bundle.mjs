import { readdir, lstat, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  args = process.argv.slice(2),
  get = (k) => (args.indexOf(k) < 0 ? undefined : args[args.indexOf(k) + 1]),
  version = get("--version"),
  frontend = get("--frontend"),
  out = path.resolve(
    get("--out") ?? path.join(root, "dist", `hommik-${version}.tar.gz`),
  );
if (!/^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/.test(version ?? "") || !frontend)
  throw new Error(
    "Use --version 7.0.0 --frontend ../frontend/dist [--out bundle.tar.gz]",
  );
const files = [
  {
    name: "bundle.json",
    data: Buffer.from(JSON.stringify({ version, format: 1 }) + "\n"),
  },
];
async function collect(dir, prefix) {
  for (const name of (await readdir(dir)).sort()) {
    const file = path.join(dir, name),
      info = await lstat(file);
    if (info.isSymbolicLink())
      throw new Error("Bundles cannot contain symlinks");
    if (info.isDirectory()) await collect(file, prefix + "/" + name);
    else if (info.isFile()) {
      if (info.size > 20000000) throw new Error("Bundle file exceeds limit");
      files.push({ name: prefix + "/" + name, data: await readFile(file) });
    }
  }
}
await collect(path.join(root, "agent"), "agent");
await collect(path.resolve(frontend), "frontend");
if (!files.some((f) => f.name === "frontend/index.html"))
  throw new Error("Frontend build needs index.html");
const chunks = [];
for (const f of files.sort((a, b) => a.name.localeCompare(b.name))) {
  if (Buffer.byteLength(f.name) > 100)
    throw new Error("Use asset paths shorter than 100 bytes");
  const header = Buffer.alloc(512),
    oct = (start, length, value) =>
      header.write(
        value.toString(8).padStart(length - 1, "0") + "\0",
        start,
        length,
        "ascii",
      );
  header.write(f.name, 0, 100, "utf8");
  oct(100, 8, 0o644);
  oct(108, 8, 0);
  oct(116, 8, 0);
  oct(124, 12, f.data.length);
  oct(136, 12, Number(process.env.SOURCE_DATE_EPOCH ?? 0));
  header.fill(32, 148, 156);
  header.write("0", 156);
  header.write("ustar\0", 257);
  header.write("00", 263);
  const checksum = [...header].reduce((a, b) => a + b, 0);
  header.write(checksum.toString(8).padStart(6, "0") + "\0 ", 148, 8);
  chunks.push(
    header,
    f.data,
    Buffer.alloc((512 - (f.data.length % 512)) % 512),
  );
}
chunks.push(Buffer.alloc(1024));
const buffer = gzipSync(Buffer.concat(chunks), { level: 9 });
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, buffer);
console.log(
  JSON.stringify(
    {
      version,
      downloadFile: out,
      sha256: createHash("sha256").update(buffer).digest("hex"),
      sizeBytes: buffer.length,
      files: files.length,
    },
    null,
    2,
  ),
);
