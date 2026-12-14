import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { Application } from 'express';
import { beforeAll, afterAll } from 'vitest';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { flushActivity } from '../../src/services/activity-sketch.js';

/** A real, ordinary account for data endpoint tests; never changes the application gate. */
export function authenticatedRequests() {
  let userId = '',
    cookie = '';
  beforeAll(async () => {
    const token = randomBytes(32).toString('hex');
    const user = await db.user.create({
      data: {
        email: randomUUID() + '@viewer.test',
        displayName: 'Endpoint test viewer',
        passwordHash: randomBytes(32).toString('hex'),
        emailVerified: true,
      },
    });
    userId = user.id;
    await db.session.create({
      data: {
        id: createHmac('sha256', config.SESSION_SECRET).update(token).digest('hex'),
        // Clock/scenario tests advance wall time; expiry rejection tests own their sessions.
        userId,
        expiresAt: new Date('2100-01-01T00:00:00Z'),
      },
    });
    cookie = 'hommik_session=' + token;
  });
  afterAll(async () => {
    await flushActivity();
    if (userId) await db.user.deleteMany({ where: { id: userId } });
  });
  return Object.assign(
    (app: Application) =>
      request.agent(app).set('Cookie', cookie).set('Origin', config.VITE_ORIGIN),
    { cookie: () => cookie },
  );
}
