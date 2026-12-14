import path from 'node:path';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { afterEach, expect, it, vi } from 'vitest';
import { simulatorOptions } from '../scripts/lib/simulator-options.js';
import { SimulatorHttp } from '../scripts/lib/simulator-http.js';
import { SimulatorState } from '../scripts/lib/simulator-state.js';
import { z } from 'zod';
import fixture from '../tests/mocks/data/v30-device-simulator.json' with { type: 'json' };
const roots: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  for (const root of roots.splice(0)) {
    if (
      path.dirname(root) !== process.cwd() ||
      !path.basename(root).startsWith('.test-device-simulator-')
    )
      throw new Error('Invalid owned simulator test directory.');
    await rm(root, { recursive: true, force: true });
  }
});
it.each(fixture.accepted)('accepts the exact specified CLI request $args', ({ args, options }) =>
  expect(simulatorOptions(args, 'http://localhost:3001')).toEqual(options),
);
it.each(fixture.rejected)('rejects invalid CLI input %j before requests', (...args) =>
  expect(() => simulatorOptions(args, 'http://localhost:3001')).toThrow(),
);
it('uses the documented defaults', () => {
  expect(simulatorOptions([], 'http://localhost:3001')).toEqual({
    base: 'http://localhost:3001',
    ...fixture.defaults,
  });
});
it('preserves the legacy credential file while adopting and isolating fleet state', async () => {
  const root = await mkdtemp(path.join(process.cwd(), '.test-device-simulator-'));
  roots.push(root);
  await mkdir(path.join(root, 'var'));
  const filename = path.join(root, 'var/device-simulator.json');
  const legacy = JSON.stringify({
    base: 'http://localhost:3001',
    deviceId: 'legacy-device',
    deviceToken: 'a'.repeat(64),
  });
  await writeFile(filename, legacy);
  const options = simulatorOptions([], 'http://localhost:3001');
  const state = await SimulatorState.open(root, options);
  expect(state.devices).toHaveLength(1);
  await state.save();
  expect((await SimulatorState.open(root, options)).devices).toEqual(state.devices);
  expect(await readFile(filename, 'utf8')).toBe(legacy);
  expect(
    (await SimulatorState.open(root, { ...options, base: 'http://localhost:3102' })).devices,
  ).toEqual([]);
});
it('refuses corrupt stored credentials without overwriting them', async () => {
  const root = await mkdtemp(path.join(process.cwd(), '.test-device-simulator-'));
  roots.push(root);
  await mkdir(path.join(root, 'var'));
  const filename = path.join(root, 'var/device-simulator.json');
  await writeFile(filename, 'preserve-corrupt-evidence');
  await expect(
    SimulatorState.open(root, simulatorOptions([], 'http://localhost:3001')),
  ).rejects.toThrow('preserved');
  expect(await readFile(filename, 'utf8')).toBe('preserve-corrupt-evidence');
});
it('honors Retry-After and makes the wait cancellable', async () => {
  vi.useFakeTimers();
  const controller = new AbortController();
  const outbound = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'RATE_LIMITED' } }), {
        status: 429,
        headers: { 'Retry-After': '60' },
      }),
    )
    .mockResolvedValue(new Response('{"ok":true}'));
  const http = new SimulatorHttp(
    'http://localhost:3001',
    'http://localhost:5173',
    controller.signal,
  );
  const pending = http.call('/api/v1/cities', z.object({ ok: z.boolean() }));
  const rejected = expect(pending).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(59000);
  expect(outbound).toHaveBeenCalledTimes(1);
  controller.abort();
  await rejected;
  expect(outbound).toHaveBeenCalledTimes(1);
});
it('does not retry a registration with an unknown transport outcome or leak its payload', async () => {
  const outbound = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('private-provider-detail'));
  const http = new SimulatorHttp(
    'http://localhost:3001',
    'http://localhost:5173',
    new AbortController().signal,
  );
  await expect(
    http.call('/api/v1/devices/register', z.unknown(), 'POST', { hardwareSerial: 'private-value' }),
  ).rejects.toThrow('TRANSPORT_ERROR');
  expect(outbound).toHaveBeenCalledTimes(1);
});
