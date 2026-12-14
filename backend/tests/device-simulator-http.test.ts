import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { runDeviceSimulator } from '../scripts/lib/device-simulator.js';
import { simulatorOptions } from '../scripts/lib/simulator-options.js';
import { SimulatorState } from '../scripts/lib/simulator-state.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';

it('uses real registration and heartbeat endpoints, persists the device and leaves pairing to its owner', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'hommik-device-simulator-'));
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const options = simulatorOptions(['--once'], base);
  const messages: string[] = [];
  const dependencies = {
    root, origin: config.PUBLIC_APP_URL, signal: new AbortController().signal,
    nodeEnv: 'test', log: (message: string) => messages.push(message),
  };
  try {
    expect(await runDeviceSimulator(options, dependencies)).toMatchObject({ devices: 1, heartbeats: 1, skipped: 1, errors: 0 });
    const state = await SimulatorState.open(root, options);
    expect(state.devices).toHaveLength(1);
    const credential = state.devices[0]!;
    expect(await db.device.findUnique({ where: { id: credential.deviceId } })).toMatchObject({ ownerId: null });
    expect(messages.some(message => message.includes('pair '))).toBe(true);
    expect(messages.join('\n')).not.toContain(credential.deviceToken);
    await runDeviceSimulator(options, dependencies);
    expect((await SimulatorState.open(root, options)).devices).toEqual(state.devices);
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await rm(root, { recursive: true, force: true });
  }
});
