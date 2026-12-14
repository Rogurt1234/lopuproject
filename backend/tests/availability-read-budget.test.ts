import express from 'express';
import request from 'supertest';
import { setTimeout as pause } from 'node:timers/promises';
import { expect, it } from 'vitest';
import { readBudget } from '../src/middleware/read-budget.js';
import { requestContext } from '../src/lib/request-context.js';
import { errorHandler } from '../src/lib/errors.js';
it('answers a stalled read once and discards a late successful result', async () => {
  const app = express();
  let completed = false;
  app.use((_req, _res, next) =>
    requestContext.run({ requestId: 'budget-test', deadlineAt: Date.now() + 25 }, next),
  );
  app.use(readBudget);
  app.get('/slow', async (_req, res) => {
    await pause(80);
    res.json({ value: 1 });
    completed = true;
  });
  app.get('/ok', (_req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  const response = await request(app).get('/slow');
  expect(response.status).toBe(503);
  expect(response.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  await pause(100);
  expect(completed).toBe(true);
  await request(app).get('/ok').expect(200);
});
it('does not impose a deadline on an SSE connection', async () => {
  const app = express();
  app.use((_req, _res, next) => requestContext.run({ requestId: 'stream-test' }, next));
  app.use(readBudget);
  app.get('/stream', async (_req, res) => {
    await pause(40);
    res.type('text/event-stream').send(': heartbeat\n\n');
  });
  const response = await request(app).get('/stream').expect(200);
  expect(response.text).toContain(': heartbeat');
});
