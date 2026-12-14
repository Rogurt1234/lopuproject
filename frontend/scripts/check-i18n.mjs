#!/usr/bin/env node
/**
 * Untranslated-string check (npm run check:i18n).
 * 1. et and en must have the same key tree (TypeScript also enforces this via `Messages`).
 * 2. No user-visible text may be hard-coded in components: JSX text with letters, and literal
 *    aria-label / title / placeholder / alt attributes, are reported with file and line.
 * Units and codes that read the same in every language are allowed explicitly below.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const ALLOWED = new Set(['EUR/MWh', 'MAE', 'RMSE', 'Ctrl+K', 'EUR', 'MW', '°C', 'pp', 'P/E', 'Hommik', 'abc', '123', 'Home Assistant', 'Shelly']);

async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await files(full)));
    else if (/\.tsx$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Key paths of a messages object; functions and arrays are leaves. */
function keys(value, prefix = '') {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

const problems = [];

// 1. Same keys in every language. The dictionaries are TypeScript; read them through a light transform.
const ts = await import('typescript').catch(() => null);
if (ts) {
  const dictionaries = {};
  for (const lang of ['et', 'en']) {
    const source = await readFile(path.join(root, 'i18n', `${lang}.ts`), 'utf8');
    const js = ts.default.transpileModule(source.replace(/^import .*$/gm, ''), { compilerOptions: { module: ts.default.ModuleKind.ESNext, target: ts.default.ScriptTarget.ES2022 } }).outputText;
    const url = 'data:text/javascript;base64,' + Buffer.from(js.replace(/\btype Messages = typeof et;?/, '')).toString('base64');
    const module = await import(url);
    dictionaries[lang] = new Set(keys(module[lang]));
  }
  for (const lang of ['en']) {
    for (const key of dictionaries.et) if (!dictionaries[lang].has(key)) problems.push(`i18n/${lang}.ts: missing key ${key}`);
    for (const key of dictionaries[lang]) if (!dictionaries.et.has(key)) problems.push(`i18n/${lang}.ts: extra key ${key}`);
  }
} else {
  problems.push('typescript is not installed; cannot compare dictionaries');
}

// 2. Hard-coded text in components.
const LETTERS = /[A-Za-zÀ-žА-яЁё]{2,}/;
// Generics and comparisons look like tags (Promise<T>, a < b && c > d): skip code-shaped text.
const CODE = /[=&|()?:;[\]]|^(Promise|Partial|Record|Array|Set|Map|Tile|request)$|^[a-z]+$|\w\.\w/;
for (const file of await files(root)) {
  const rel = path.relative(root, file).replaceAll('\\', '/');
  if (rel.startsWith('i18n/')) continue;
  const lines = (await readFile(file, 'utf8')).split('\n');
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    // JSX text between tags: >Some words<
    for (const match of line.matchAll(/>([^<>{}`]+)</g)) {
      const text = match[1].trim();
      if (text && LETTERS.test(text) && !ALLOWED.has(text) && !CODE.test(text)) problems.push(`${rel}:${index + 1}: text "${text}"`);
    }
    // A JSX text line on its own (between a line ending with > and one starting with <).
    if (/^[A-Za-zÀ-žА-яЁё][^<>{}=;()]*$/.test(trimmed) && LETTERS.test(trimmed) && !ALLOWED.has(trimmed)) {
      const before = (lines[index - 1] ?? '').trim();
      const after = (lines[index + 1] ?? '').trim();
      if (before.endsWith('>') && after.startsWith('<')) problems.push(`${rel}:${index + 1}: text "${trimmed}"`);
    }
    for (const match of line.matchAll(/\b(aria-label|title|placeholder|alt)="([^"]*)"/g)) {
      if (LETTERS.test(match[2]) && !ALLOWED.has(match[2])) problems.push(`${rel}:${index + 1}: ${match[1]}="${match[2]}"`);
    }
  });
}

if (problems.length > 0) {
  console.error(`Untranslated or mismatched strings (${problems.length}):\n` + problems.map((problem) => `  ${problem}`).join('\n'));
  process.exit(1);
}
console.log('i18n: et and en have the same keys; no hard-coded UI text found.');
