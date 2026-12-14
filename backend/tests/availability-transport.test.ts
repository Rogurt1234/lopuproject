import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { afterEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import * as airport from '../src/services/daily/airport.js';
import * as transit from '../src/services/daily/national-transit.js';
import { db } from '../src/db/client.js';
const viewerRequest = authenticatedRequests();

const app = createApp();
afterEach(() => vi.restoreAllMocks());
it('includes a hanging cookie lookup in the same transport request budget', async () => {
  vi.spyOn(db.session, 'findUnique').mockImplementation(
    () => new Promise<never>(() => {}) as unknown as ReturnType<typeof db.session.findUnique>,
  );
  const started = performance.now();
  await request(app)
    .get('/api/v1/transport/status')
    .set('Cookie', 'hommik_session=' + 'a'.repeat(64))
    .expect(503);
  expect(performance.now() - started).toBeLessThan(3000);
});
it.each(['airport', 'status'] as const)(
  'bounds a hung %s dependency below three seconds',
  async (kind) => {
    if (kind === 'airport')
      vi.spyOn(airport, 'airport').mockImplementation(() => new Promise<never>(() => {}));
    if (kind === 'status')
      vi.spyOn(transit, 'transitStatus').mockImplementation(() => new Promise<never>(() => {}));
    const started = performance.now();
    const result = await viewerRequest(app)
      .get('/api/v1/transport/' + kind)
      .expect(503);
    expect(result.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
    expect(performance.now() - started).toBeLessThan(3000);
  },
);
