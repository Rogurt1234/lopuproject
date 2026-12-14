import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import * as operations from '../src/operations.generated.js';
import * as hooks from '../src/hooks.generated.js';
import { streamEventNames } from '../src/events.generated.js';
it('covers every published operation exactly once and records the exact source schema', async () => {
  const raw = await readFile(new URL('../../../backend/openapi.json', import.meta.url), 'utf8');
  const document = JSON.parse(raw) as {
    paths: Record<string, Record<string, { operationId: string }>>;
    'x-hommik-sse': { events: Record<string, unknown> };
  };
  const manifest = JSON.parse(
    await readFile(new URL('../src/manifest.generated.json', import.meta.url), 'utf8'),
  ) as {
    schemaSha256: string;
    operations: {
      id: string;
      hook: string;
      representation: string;
      canonicalHook?: string;
      moneyHook?: string;
    }[];
  };
  const ids = Object.values(document.paths)
    .flatMap((methods) => Object.values(methods).map((operation) => operation.operationId))
    .sort();
  expect(manifest.operations.map((operation) => operation.id).sort()).toEqual(ids);
  expect(manifest.schemaSha256).toBe(createHash('sha256').update(raw).digest('hex'));
  for (const operation of manifest.operations) {
    expect(typeof (operations as Record<string, unknown>)[operation.id], operation.id).toBe(
      'function',
    );
    expect(typeof (hooks as Record<string, unknown>)[operation.hook], operation.hook).toBe(
      'function',
    );
    if (operation.canonicalHook) {
      expect(typeof (operations as Record<string, unknown>)[operation.id + 'V2']).toBe('function');
      expect(typeof (hooks as Record<string, unknown>)[operation.canonicalHook]).toBe('function');
    }
    if (operation.moneyHook) {
      expect(typeof (operations as Record<string, unknown>)[operation.id + 'Money']).toBe(
        'function',
      );
      expect(typeof (hooks as Record<string, unknown>)[operation.moneyHook]).toBe('function');
    }
  }
  expect([...streamEventNames].sort()).toEqual(Object.keys(document['x-hommik-sse'].events).sort());
  expect(manifest.operations.filter((operation) => operation.moneyHook)).toHaveLength(14);
});
