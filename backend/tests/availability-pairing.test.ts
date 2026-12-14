import { afterAll, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
const app = createApp();
let deviceId: string | undefined;
afterAll(async () => {
  if (deviceId) await db.device.deleteMany({ where: { id: deviceId } });
});
it('bootstraps an unpaired device without a user session and retains owner-claim security', async () => {
  const registered = await request(app)
    .post('/api/v1/devices/register')
    .send({ hardwareSerial: 'bootstrap-test-' + randomUUID() })
    .expect(201);
  deviceId = registered.body.deviceId as string;
  const authorization = 'Bearer ' + String(registered.body.deviceToken);
  const code = await request(app)
    .post('/api/v1/devices/pairing-code')
    .set('Authorization', authorization)
    .send({})
    .expect(200);
  expect(code.body.code).toMatch(/^[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}$/);
  expect(code.body.qrUrl).toContain(encodeURIComponent(String(code.body.code)));
  const status = await request(app)
    .get(`/api/v1/devices/${deviceId}/status`)
    .set('Authorization', authorization)
    .expect(200);
  expect(status.body.device.paired).toBe(false);
  expect(status.body.owner).toBeNull();
  await request(app).post('/api/v1/devices/pair').send({ code: code.body.code }).expect(401);
  await request(app).get('/api/v1/me/preferences').set('Authorization', authorization).expect(403);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test listener missing');
  const controller = new AbortController();
  try {
    const stream = await fetch(`http://127.0.0.1:${address.port}/api/v1/stream`, {
      headers: { Authorization: authorization },
      signal: controller.signal,
    });
    expect(stream.status).toBe(403);
    expect(await stream.json()).toMatchObject({ error: { code: 'DEVICE_UNPAIRED' } });
    const setup = await fetch(`http://127.0.0.1:${address.port}/api/v1/stream?topics=device`, {
      headers: { Authorization: authorization },
      signal: controller.signal,
    });
    expect(setup.status).toBe(200);
    expect(setup.headers.get('content-type')).toContain('text/event-stream');
    await setup.body?.cancel();
  } finally {
    controller.abort();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
