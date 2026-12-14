/**
 * Builds the captive portal page (portal/portal.html + portal.css + portal.js) into one self-contained file:
 * <outDir>/portal/index.html, with the CSS and JavaScript minified and inlined, system fonts, no external requests.
 * <outDir>/portal/csp.txt holds the Content-Security-Policy the device agent must send with it: the inline style and
 * script are allowed by their SHA-256 hashes, nothing else may load. Runs at the end of `vite build` (vite.config.ts)
 * or alone: `node scripts/build-portal.mjs <outDir>`.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

/** Mobile browsers back to iOS 12 and Android WebView 70 (captive-portal sheets are often old). */
const TARGET = ['es2017', 'safari12', 'chrome70'];
const LIMIT = 30_000;

const sha256 = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

export async function buildPortal(root, outDir) {
  const source = (name) => readFileSync(join(root, 'portal', name), 'utf8');
  const css = (await transform(source('portal.css'), { loader: 'css', minify: true, target: TARGET })).code.trim();
  const js = (await transform(source('portal.js'), { loader: 'js', minify: true, target: TARGET })).code.trim();
  const template = source('portal.html').replace(/>\s+</g, '><').trim();
  if (!template.includes('<style>/*STYLE*/</style>') || !template.includes('<script>/*SCRIPT*/</script>')) {
    throw new Error('portal.html needs the <style>/*STYLE*/</style> and <script>/*SCRIPT*/</script> slots');
  }
  // Function replacements: minified code may contain `$&`-like sequences.
  const page = template.replace('<style>/*STYLE*/</style>', () => `<style>${css}</style>`).replace('<script>/*SCRIPT*/</script>', () => `<script>${js}</script>`);
  const csp = [
    "default-src 'none'",
    `style-src ${sha256(css)}`,
    `script-src ${sha256(js)}`,
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
  const bytes = Buffer.byteLength(page, 'utf8');
  if (bytes > LIMIT) throw new Error(`captive portal is ${bytes} bytes; the limit is ${LIMIT}`);
  const dir = join(outDir, 'portal');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page);
  writeFileSync(join(dir, 'csp.txt'), `${csp}\n`);
  return { bytes, csp };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const out = resolve(process.argv[2] ?? join(root, 'dist'));
  buildPortal(root, out).then(({ bytes }) => console.log(`portal/index.html ${bytes} bytes`));
}
