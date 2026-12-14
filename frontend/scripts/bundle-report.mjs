#!/usr/bin/env node
/**
 * Bundle report and budget check for a production build (`vite build` with `build.manifest`).
 *
 *   node scripts/bundle-report.mjs [--dist dist] [--check] [--chunks] [--md] [--json file] [--budgets bundle-budgets.json]
 *
 * Every budget is initial JavaScript after gzip: the listed manifest entries plus everything they import statically.
 * Dynamic imports (lazy routes, MapLibre, charts) are not initial and are not counted. Output is quiet by default:
 * the budget table and any failure. `--chunks` adds every emitted file (raw, gzip, brotli).
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const dist = option('--dist', 'dist');
const manifestPath = join(dist, '.vite', 'manifest.json');
if (!existsSync(manifestPath)) {
  console.error(`No manifest at ${manifestPath}. Build with build.manifest enabled first.`);
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

/** Budgets live in bundle-budgets.json next to package.json (or --budgets <file>). */
const config = JSON.parse(readFileSync(option('--budgets', 'bundle-budgets.json'), 'utf8'));
const budgets = config.budgets;
/** The captive portal is one self-contained page; its limit is on the raw bytes the phone downloads. */
const PORTAL = { file: join(dist, config.portal.file), limit: config.portal.limit };

const cache = new Map();
function measure(file) {
  const cached = cache.get(file);
  if (cached) return cached;
  const bytes = readFileSync(join(dist, file));
  const result = {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
  cache.set(file, result);
  return result;
}

/**
 * The manifest record for a source path. Chunks that index.html's inline bootstrap imports dynamically are sometimes
 * keyed by chunk name (`_main-<hash>.js`) instead of their source path, so the entry's file name is the fallback.
 */
function resolveKey(key) {
  if (manifest[key]) return key;
  const name = key.split('/').pop().replace(/.[jt]sx?$/, '');
  const match = Object.entries(manifest).find(([, record]) => (record.isEntry || record.isDynamicEntry) && record.name === name);
  return match ? match[0] : key;
}

/** Initial files of one budget: the entries' own chunks and their static import closure. */
function initialFiles(keys) {
  const seen = new Set();
  const files = new Set();
  const visit = (key) => {
    if (seen.has(key)) return;
    seen.add(key);
    const record = manifest[key];
    if (!record) throw new Error(`Manifest has no entry "${key}"`);
    if (record.file.endsWith('.js')) files.add(record.file);
    for (const child of record.imports ?? []) visit(child);
  };
  keys.map(resolveKey).forEach(visit);
  return [...files];
}

const kb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`;
const rows = [];
let failed = false;
for (const budget of budgets) {
  if (budget.pending && !budget.keys.every((key) => manifest[resolveKey(key)])) {
    rows.push({ name: budget.name, gzip: 0, limit: budget.limit, ok: true, pending: true, files: [] });
    continue;
  }
  try {
    const files = initialFiles(budget.keys);
    const total = files.reduce((sum, file) => sum + measure(file).gzip, 0);
    const ok = total <= budget.limit;
    if (!ok) failed = true;
    rows.push({ name: budget.name, gzip: total, limit: budget.limit, ok, files });
  } catch (error) {
    failed = true;
    rows.push({ name: budget.name, gzip: 0, limit: budget.limit, ok: false, error: String(error.message ?? error), files: [] });
  }
}

let portal = null;
if (existsSync(PORTAL.file)) {
  const bytes = readFileSync(PORTAL.file);
  portal = { raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length, limit: PORTAL.limit, ok: bytes.length <= PORTAL.limit };
  if (!portal.ok) failed = true;
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}
const emitted = walk(dist)
  .map((full) => relative(dist, full).split(sep).join('/'))
  .filter((file) => /\.(js|css|woff2?|html)$/.test(file) && !file.startsWith('.vite/'));
const chunks = emitted.map((file) => ({ file, ...measure(file) })).sort((a, b) => b.gzip - a.gzip);
const fonts = chunks.filter((chunk) => /\.woff2?$/.test(chunk.file));

if (has('--md')) {
  console.log('| Budget | Initial JS (gzip) | Limit | |\n|---|---:|---:|---|');
  for (const row of rows) console.log(`| ${row.name} | ${row.pending ? '–' : kb(row.gzip)} | ${kb(row.limit)} | ${row.pending ? 'not built yet' : row.error ? row.error : row.ok ? 'ok' : 'over'} |`);
  if (portal) console.log(`| captive portal (raw) | ${kb(portal.raw)} | ${kb(portal.limit)} | ${portal.ok ? 'ok' : 'over'} |`);
  if (has('--chunks')) {
    console.log('\n| File | Minified | gzip | brotli |\n|---|---:|---:|---:|');
    for (const chunk of chunks) console.log(`| ${chunk.file} | ${kb(chunk.raw)} | ${kb(chunk.gzip)} | ${kb(chunk.brotli)} |`);
  }
} else {
  for (const row of rows) {
    const status = row.pending ? 'pending (entry not built yet)' : row.error ? `ERROR ${row.error}` : row.ok ? 'ok' : 'OVER BUDGET';
    console.log(`${row.name.padEnd(30)} ${kb(row.gzip).padStart(10)} / ${kb(row.limit).padStart(9)}  ${status}`);
    if (!row.ok && !row.error) for (const file of row.files) console.log(`    ${file.padEnd(60)} ${kb(measure(file).gzip).padStart(10)}`);
  }
  if (portal) console.log(`${'captive portal (raw)'.padEnd(30)} ${kb(portal.raw).padStart(10)} / ${kb(portal.limit).padStart(9)}  ${portal.ok ? 'ok' : 'OVER BUDGET'}`);
  console.log(`${chunks.length} files, ${fonts.length} font files (${kb(fonts.reduce((sum, font) => sum + font.raw, 0))})`);
  if (has('--chunks')) for (const chunk of chunks) console.log(`  ${chunk.file.padEnd(60)} ${kb(chunk.raw).padStart(10)} ${kb(chunk.gzip).padStart(10)} ${kb(chunk.brotli).padStart(10)}`);
}

if (has('--json')) writeFileSync(option('--json'), JSON.stringify({ budgets: rows, portal, chunks }, null, 2));
if (has('--check') && failed) process.exit(1);
