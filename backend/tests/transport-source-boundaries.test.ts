import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { transportVehicles } from '../src/services/transport-live.js';
import { writeCache } from '../src/services/cache.js';
import { closeStreams } from '../src/services/stream.js';
import fixture from '../tests/mocks/data/v38-transport.json' with { type: 'json' };
const viewer = authenticatedRequests(),
  mode = config.MOCK_MODE;
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  config.MOCK_MODE = mode;
  await db.$disconnect();
});
it('reconnects an opt-in vehicle subscription with a fresh filtered reset snapshot', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const vehicle = fixture.operations['GET /transport/vehicles'].response.vehicles[0]!;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController(),
        timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(
          `http://127.0.0.1:${address.port}/api/v1/stream?topics=vehicles&lines=${encodeURIComponent(vehicle.lineId)}`,
          { headers: { Cookie: viewer.cookie() }, signal: controller.signal },
        );
        expect(response.status).toBe(200);
        const reader = response.body!.getReader();
        let text = '';
        while (!/event: transport\.vehicles\ndata: [^\n]+\n\n/.test(text)) {
          const next = await reader.read();
          if (next.done) throw new Error('Vehicle frame missing');
          text += new TextDecoder().decode(next.value);
        }
        const frame = text.split('event: transport.vehicles\n')[1]!.split('\n\n')[0]!;
        const body: unknown = JSON.parse(frame.replace(/^data: /, ''));
        expect(body).toMatchObject({
          reset: true,
          vehicles: [expect.objectContaining({ lineId: vehicle.lineId })],
        });
        expect(text).not.toContain('event: notification.unread');
        controller.abort();
      } finally {
        clearTimeout(timeout);
        controller.abort();
      }
    }
  } finally {
    closeStreams();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
it('rejects fixture cache observations when the real GPS source fails', async () => {
  const value = fixture.operations['GET /transport/vehicles'].response.vehicles;
  await writeCache('transport:vehicles:v38', value, 86400000, 'fixture');
  config.MOCK_MODE = false;
  const network = vi.fn<typeof fetch>().mockRejectedValue(new Error('Source offline'));
  vi.stubGlobal('fetch', network);
  try {
    const result = await transportVehicles();
    expect(result).toMatchObject({
      available: false,
      stale: true,
      vehicles: [],
      lastUpdateAt: null,
    });
    expect(network).toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    config.MOCK_MODE = true;
  }
});
