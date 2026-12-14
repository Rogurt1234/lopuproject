import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import { db } from '../src/db/client.js';
import { assertTestDatabase } from './test-environment.mjs';
import { createApp } from '../src/app.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { tokenHash } from '../src/services/account-security.js';
import { publishDeviceStream, publishStream, closeStreams } from '../src/services/stream.js';
import { replaceTraffic } from '../src/services/maps/traffic.js';
import type { GeoFeature } from '../src/api/v4-types.js';
assertTestDatabase(process.env);
const count = 1000,
  user = await db.user.create({
    data: {
      email: 'isolated-load@example.invalid',
      passwordHash: 'unusable-load-account',
      displayName: 'Isolated load fixture',
    },
  }),
  tokens = Array.from({ length: count }, () => randomBytes(32).toString('hex')),
  settings = defaultDisplaySettings();
for (let offset = 0; offset < count; offset += 100)
  await db.device.createMany({
    data: tokens.slice(offset, offset + 100).map((token, i) => ({
      id: `load-${offset + i}`,
      serialHash: tokenHash(`isolated:${offset + i}`),
      serialSuffix: String(offset + i).padStart(4, '0'),
      tokenHash: tokenHash(token),
      ownerId: user.id,
      generation: 1,
      settings,
    })),
  });
const server = createApp().listen({ port: 0, host: '127.0.0.1', backlog: 2048 });
await once(server, 'listening');
const address = server.address();
if (!address || typeof address === 'string') throw new Error('No load port');
const base = `http://127.0.0.1:${address.port}`,
  connections: { abort: AbortController; reader: ReadableStreamDefaultReader<Uint8Array> }[] = [],
  rssBefore = process.memoryUsage().rss,
  start = performance.now();
try {
  const ready: typeof connections = [];
  for (let offset = 0; offset < tokens.length; offset += 100)
    ready.push(
      ...(await Promise.all(
        tokens.slice(offset, offset + 100).map(async (token) => {
          const abort = new AbortController(),
            timeout = setTimeout(() => abort.abort(), 60000),
            response = await fetch(base + '/api/v1/stream', {
              headers: { Authorization: 'Bearer ' + token },
              signal: abort.signal,
            });
          clearTimeout(timeout);
          if (response.status !== 200) throw new Error(`Load stream HTTP ${response.status}`);
          const reader = response.body!.getReader();
          await reader.read();
          const item = { abort, reader };
          connections.push(item);
          return item;
        }),
      )),
    );
  const connectMs = performance.now() - start,
    deliveryStart = performance.now(),
    privateFrame = await publishDeviceStream(
      'device.settings',
      {
        deviceId: 'load-0',
        generation: 1,
        settings: { ...settings, dayBrightness: 71 },
        updatedAt: new Date().toISOString(),
      },
      'load-0',
      1,
    ),
    decoder = new TextDecoder();
  let privateText = '';
  while (!privateText.includes(`id: ${privateFrame.id}\n`)) {
    const chunk = await ready[0]!.reader.read();
    if (chunk.done) throw new Error('Target disconnected');
    privateText += decoder.decode(chunk.value);
  }
  const targetedDeliveryMs = performance.now() - deliveryStart;
  const publicStart = performance.now(),
    publicFrame = await publishStream('electricity.published', {
      area: 'ee',
      date: new Date().toISOString().slice(0, 10),
      resolutionMinutes: 15,
      slotCount: 96,
      updatedAt: new Date().toISOString(),
      stale: false,
    });
  const delivered = await Promise.all(
    ready.map(async (c, index) => {
      let text = '';
      while (!text.includes(`id: ${publicFrame.id}\n`)) {
        const chunk = await c.reader.read();
        if (chunk.done) throw new Error('A display disconnected before fanout');
        text += decoder.decode(chunk.value);
      }
      if (index !== 0 && text.includes('device.settings'))
        throw new Error('Private settings leaked');
      return performance.now() - publicStart;
    }),
  );
  const traffic: Record<string, { p50Ms: number; p95Ms: number; maxMs: number; features: number }> =
    {};
  const stamp = new Date().toISOString();
  for (const layer of ['ships', 'flights'] as const) {
    const points: GeoFeature[] = Array.from({ length: 50000 }, (_, i) => ({
      type: 'Feature',
      id: String(i),
      geometry: {
        type: 'Point',
        coordinates: [((i * 137.508) % 360) - 180, ((i * 17.53) % 180) - 90],
      },
      properties: {
        id: String(i),
        layer,
        title: 'Isolated traffic load fixture',
        severity: 0,
        startedAt: stamp,
        updatedAt: stamp,
        source: layer === 'ships' ? 'aisstream' : 'opensky',
        sourceUrl: layer === 'ships' ? 'https://aisstream.io/' : 'https://opensky-network.org/',
        data: { shipType: 70 },
      },
    }));
    replaceTraffic(layer, points);
    await fetch(base + `/api/v1/layers/${layer}?zoom=4`).then((r) => r.arrayBuffer());
    const times: number[] = [];
    let features = 0;
    for (let i = 0; i < 20; i++) {
      const began = performance.now(),
        r = await fetch(base + `/api/v1/layers/${layer}?zoom=4`),
        data = (await r.json()) as { features: unknown[]; rendering: { pointCount: number } };
      if (r.status !== 200 || data.rendering.pointCount !== 50000)
        throw new Error('Traffic load snapshot invalid');
      features = data.features.length;
      times.push(performance.now() - began);
    }
    times.sort((a, b) => a - b);
    traffic[layer] = { p50Ms: times[10]!, p95Ms: times[18]!, maxMs: times.at(-1)!, features };
    replaceTraffic(layer, []);
  }
  const report = {
    checkedAt: new Date().toISOString(),
    host: {
      platform: os.platform(),
      arch: os.arch(),
      node: process.version,
      cpu: os.cpus()[0]?.model,
      logicalCpus: os.cpus().length,
    },
    isolated: true,
    devices: count,
    connected: ready.length,
    connectionRampBatchSize: 100,
    connectMs,
    targetedDeliveryMs,
    publicDelivered: delivered.length,
    publicMaxDeliveryMs: Math.max(...delivered),
    privateLeaks: 0,
    rssBeforeMiB: rssBefore / 1048576,
    rssAfterMiB: process.memoryUsage().rss / 1048576,
    traffic,
    passed: targetedDeliveryMs < 2000 && Object.values(traffic).every((v) => v.maxMs < 300),
  };
  await writeFile('verification/v7-device-load.json', JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
} finally {
  for (const c of connections) {
    c.abort.abort();
    await c.reader.cancel().catch(() => undefined);
  }
  closeStreams();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
}
