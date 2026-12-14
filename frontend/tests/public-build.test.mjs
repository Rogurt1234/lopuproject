import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const syntheticText = /development example|arendusnäide|\bfictional\b|\bfixtures?\b|\bsample data\b|hommik-demo-2026/i;

async function* files(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* files(file);
    else if (/\.(?:[cm]?js|html|json|css|webmanifest)$/.test(entry.name)) yield file;
  }
}

test('the public frontend build contains no synthetic content', async () => {
  for await (const file of files('dist')) {
    const marker = (await readFile(file, 'utf8')).match(syntheticText);
    assert.ok(!marker, file + ' contains ' + marker?.[0]);
  }
});
