import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { CANONICAL_JSON } from '../src/api/conventions/negotiation.js';

const agent = request.agent(createApp()).set('Origin', 'http://localhost:5173');
let userId = '';
beforeAll(async () => {
  await seed();
  const registered = await agent
    .post('/api/v1/auth/register')
    .send({
      email: 'canonical-input-' + randomUUID() + '@hommik.test',
      password: 'Cedar_Delta!Safe_57921',
      displayName: 'Canonical inputs',
    })
    .expect(201);
  userId = String(registered.body.user.id);
});
afterAll(async () => {
  if (userId) await db.user.delete({ where: { id: userId } });
});
it('persists canonical preference patches without resetting omitted nested settings', async () => {
  await agent
    .put('/api/v1/me/preferences')
    .send({
      display: { theme: 'dark' },
      notifications: { electricityAboveCents: 35 },
      energy: { sellerMarginCentsKwh: 2 },
    })
    .expect(200);
  await agent
    .put('/api/v1/me/preferences')
    .set('Content-Type', CANONICAL_JSON)
    .send({
      notifications: {
        electricityBelow: { amount: 5, currency: 'EUR', unit: 'c/kWh', incVat: true },
      },
    })
    .expect(200);
  const saved = await agent.get('/api/v1/me/preferences').expect(200);
  expect(saved.body).toMatchObject({
    display: { theme: 'dark' },
    notifications: { electricityBelowCents: 5, electricityAboveCents: 35 },
    energy: { sellerMarginCentsKwh: 2 },
  });
  await agent
    .put('/api/v1/onboarding/steps/energy')
    .set('Content-Type', CANONICAL_JSON)
    .send({
      data: { sellerMargin: { amount: 0.75, currency: 'EUR', unit: 'c/kWh', incVat: false } },
    })
    .expect(200);
  const afterStep = await agent.get('/api/v1/me/preferences').expect(200);
  expect(afterStep.body).toMatchObject({
    display: { theme: 'dark' },
    notifications: { electricityBelowCents: 5, electricityAboveCents: 35 },
    energy: { sellerMarginCentsKwh: 0.75 },
  });
});
it('rejects a conflicting portfolio price currency before changing the stored holding', async () => {
  const holding = await db.holding.create({
    data: {
      userId,
      symbol: 'AAPL',
      quantity: 2,
      buyPrice: 10,
      currency: 'USD',
      boughtAt: '2026-01-02',
    },
  });
  await agent
    .put('/api/v1/me/portfolio/' + holding.id)
    .set('Content-Type', CANONICAL_JSON)
    .send({
      buyPrice: { amount: 20, currency: 'EUR', unit: 'quote', incVat: null },
      currency: 'USD',
    })
    .expect(400);
  expect(await db.holding.findUniqueOrThrow({ where: { id: holding.id } })).toMatchObject({
    buyPrice: 10,
    currency: 'USD',
    quantity: 2,
  });
  const updated = await agent
    .put('/api/v1/me/portfolio/' + holding.id)
    .set('Content-Type', CANONICAL_JSON)
    .set('Accept', CANONICAL_JSON)
    .send({
      buyPrice: { amount: 20, currency: 'USD', unit: 'quote', incVat: null },
      currency: 'USD',
    })
    .expect(200);
  expect(updated.body.data.holding.buyPrice).toEqual({
    amount: 20,
    currency: 'USD',
    unit: 'quote',
    incVat: null,
  });
  expect(await db.holding.findUniqueOrThrow({ where: { id: holding.id } })).toMatchObject({
    buyPrice: 20,
    currency: 'USD',
    quantity: 2,
  });
});
