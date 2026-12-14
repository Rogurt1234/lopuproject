import { beforeAll, beforeEach, afterEach, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { emailEndpoints } from '../src/api/v16-email.js';
import { sendTemplateEmail } from '../src/services/email/send.js';
import { smtpProvider } from '../src/services/email/provider.js';
import { unsubscribeToken, recipientHash, emailHash } from '../src/services/email/policy.js';
import { bounceSignature } from '../src/services/email/bounces.js';
import { emailRetention } from '../src/services/email/retention.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { additionalAccountData } from '../src/services/account-export.js';
import { loadEmailFixtures } from '../tests/mocks/v16-email.js';
import raw from '../tests/mocks/data/v16-email.json' with { type: 'json' };
const app = createApp(),
  origin = 'http://localhost:5173',
  admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin),
  other = request.agent(app).set('Origin', origin),
  prefix = 'email-' + randomUUID();
const original = {
  SMTP_HOST: config.SMTP_HOST,
  SMTP_FROM: config.SMTP_FROM,
  SMTP_BOUNCE_SECRET: config.SMTP_BOUNCE_SECRET,
  SMTP_DKIM_SIGNED: config.SMTP_DKIM_SIGNED,
  MOCK_MODE: config.MOCK_MODE,
};
let userId = '',
  adminId = '',
  otherId = '';
const email = prefix + 'user@hommik.test';
const path = '/api/v1';
const reset = () => ({
  kind: 'reset' as const,
  link: new URL('/taasta-parool?token=private-reset-content', config.PUBLIC_APP_URL).href,
});
beforeAll(async () => {
  await seed();
  for (const [agent, name] of [
    [admin, 'admin'],
    [user, 'user'],
    [other, 'other'],
  ] as const) {
    const r = await agent
      .post(path + '/auth/register')
      .send({
        email: prefix + name + '@hommik.test',
        displayName: name,
        password: 'Maple!Cedar_River_73829',
      })
      .expect(201);
    if (name === 'user') userId = String(r.body.user.id);
    else if (name === 'admin') adminId = String(r.body.user.id);
    else otherId = String(r.body.user.id);
  }
  await db.user.update({ where: { id: adminId }, data: { role: 'admin', emailVerified: true } });
});
beforeEach(async () => {
  Object.assign(config, {
    SMTP_HOST: 'smtp.local-test.invalid',
    SMTP_FROM: 'hommik@hommik.test',
    SMTP_BOUNCE_SECRET: 'test-bounce-secret-with-more-than-32-characters',
    MOCK_MODE: false,
  });
  vi.spyOn(smtpProvider, 'send').mockResolvedValue(true);
  await db.emailDelivery.deleteMany({ where: { userId: { in: [userId, adminId, otherId] } } });
  await db.emailSuppression.deleteMany({
    where: {
      OR: [{ userId: { in: [userId, adminId, otherId] } }, { recipientHash: recipientHash(email) }],
    },
  });
  await db.emailPreference.deleteMany({ where: { userId: { in: [userId, adminId, otherId] } } });
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'email:reports:' } } });
  await user
    .put(path + '/me/preferences')
    .send({ language: 'et', notifications: { emailEnabled: false, digest: { enabled: false } } })
    .expect(200);
});
afterEach(async () => {
  vi.restoreAllMocks();
  Object.assign(config, original);
  await db.featureFlag.deleteMany({ where: { key: 'integration.email', createdById: adminId } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.emailDelivery.deleteMany({ where: { id: raw.deliveries.items[0]!.id } });
  await db.emailSuppression.deleteMany({ where: { id: raw.suppressions.items[0]!.id } });
  await db.user.deleteMany({ where: { id: { in: [userId, adminId, otherId] } } });
  await db.$disconnect();
});
it('requires account/admin authorization and gives truthful SMTP availability', async () => {
  await request(app)
    .get(path + '/me/email-settings')
    .expect(401);
  await request(app)
    .get(path + '/admin/email/deliveries')
    .expect(401);
  await user.get(path + '/admin/email/suppressions').expect(403);
  await user.delete(path + '/admin/email/suppressions/' + randomUUID()).expect(403);
  config.SMTP_HOST = '';
  const result = await user.get(path + '/me/email-settings').expect(200);
  emailEndpoints[0]!.response!.parse(result.body);
  expect(result.body).toMatchObject({
    categories: { digest: false, alerts: false, invites: true, weeklyRecap: false },
    available: false,
    reason: 'NOT_CONFIGURED',
  });
  const update = await user
    .put(path + '/me/email-settings')
    .send({ categories: { weeklyRecap: true } })
    .expect(200);
  emailEndpoints[1]!.response!.parse(update.body);
  expect(update.body.categories.weeklyRecap).toBe(true);
  expect(smtpProvider.send).not.toHaveBeenCalled();
});
it('synchronizes digest/alert consent in both directions without changing other preferences', async () => {
  await user
    .put(path + '/me/preferences')
    .send({ language: 'en', display: { theme: 'dark' } })
    .expect(200);
  const enabled = await user
    .put(path + '/me/email-settings')
    .send({ categories: { digest: true, alerts: true, invites: false } })
    .expect(200);
  expect(enabled.body.categories).toMatchObject({ digest: true, alerts: true, invites: false });
  const p = await user.get(path + '/me/preferences').expect(200);
  expect(p.body.language).toBe('en');
  expect(p.body.digestEmailEnabled).toBe(true);
  expect(p.body.notifications.emailEnabled).toBe(true);
  await user
    .put(path + '/me/preferences')
    .send({ notifications: { emailEnabled: false, digest: { enabled: false } } })
    .expect(200);
  expect((await user.get(path + '/me/email-settings')).body.categories).toMatchObject({
    digest: false,
    alerts: false,
    invites: false,
  });
  expect((await db.emailPreference.findUniqueOrThrow({ where: { userId } })).alerts).toBe(false);
  expect((await other.get(path + '/me/email-settings')).body.categories.weeklyRecap).toBe(false);
});
it('validates patches, cursor inputs, statuses and extra query/body keys', async () => {
  for (const body of [
    {},
    { categories: {} },
    { categories: { unknown: true } },
    { categories: { alerts: 'true' } },
  ])
    await user
      .put(path + '/me/email-settings')
      .send(body)
      .expect(400);
  await admin.get(path + '/admin/email/deliveries?status=delivered').expect(400);
  await admin.get(path + '/admin/email/deliveries?cursor=not-a-cursor').expect(400);
  await admin.get(path + '/admin/email/suppressions?limit=101').expect(400);
  await admin.delete(path + '/admin/email/suppressions/invalid').expect(400);
});
it('keeps GET unsubscribe read-only and accepts authenticated signed-token JSON/form POSTs', async () => {
  await user
    .put(path + '/me/email-settings')
    .send({ categories: { alerts: true, weeklyRecap: true } })
    .expect(200);
  const token = unsubscribeToken(email, 'alerts'),
    url = path + '/email/unsubscribe?token=' + token;
  const preview = await user.get(url).expect(200);
  emailEndpoints[2]!.response!.parse(preview.body);
  expect(await db.emailSuppression.count({ where: { recipientHash: recipientHash(email) } })).toBe(
    0,
  );
  await request(app).get(url).expect(401);
  const first = await user.post(url).send({ confirm: true }).expect(200);
  emailEndpoints[3]!.response!.parse(first.body);
  await user.post(url).type('form').send({ 'List-Unsubscribe': 'One-Click' }).expect(200);
  expect(await db.emailSuppression.count({ where: { recipientHash: recipientHash(email) } })).toBe(
    1,
  );
  expect((await user.get(path + '/me/email-settings')).body.categories).toMatchObject({
    alerts: false,
    weeklyRecap: true,
  });
  await user.get(path + '/email/unsubscribe?token=' + 'x'.repeat(60)).expect(400);
  await user.post(url).send({ confirm: false }).expect(400);
  await user
    .put(path + '/me/email-settings')
    .send({ categories: { alerts: true } })
    .expect(200);
  expect(
    await db.emailSuppression.count({
      where: { recipientHash: recipientHash(email), category: 'alerts' },
    }),
  ).toBe(0);
});
it('renders all producers in the recipient language without persisting message text or tokens', async () => {
  await user
    .put(path + '/me/email-settings')
    .send({ categories: { alerts: true, digest: true, weeklyRecap: true } })
    .expect(200);
  await user
    .put(path + '/me/preferences')
    .send({ language: 'en' })
    .expect(200);
  const bodies = [
    reset(),
    {
      kind: 'verification' as const,
      link: new URL('/kinnita-email?token=private-verify-content', config.PUBLIC_APP_URL).href,
    },
    {
      kind: 'invite' as const,
      householdName: 'Private household text',
      link: new URL('/households/invite?token=private-invite-content', config.PUBLIC_APP_URL).href,
    },
    { kind: 'digest' as const, date: '2026-12-03', body: 'Private digest content' },
    { kind: 'weekly-recap' as const, date: '2026-12-03', body: 'Private recap content' },
    { kind: 'alert' as const, title: 'Private alert', body: 'Private alert content' },
  ];
  for (const content of bodies)
    expect(await sendTemplateEmail({ to: email, userId, content })).toBe(true);
  expect(smtpProvider.send).toHaveBeenCalledTimes(6);
  for (const [message] of vi.mocked(smtpProvider.send).mock.calls) {
    expect(message.html).toContain('lang="en"');
    expect(message.headers['List-Unsubscribe-Post']).toBeUndefined();
  }
  const stored = JSON.stringify(await db.emailDelivery.findMany({ where: { userId } }));
  for (const forbidden of [
    email,
    'Private',
    'private-reset-content',
    'private-invite-content',
    'private-verify-content',
  ])
    expect(stored).not.toContain(forbidden);
  const mine = await additionalAccountData(userId);
  expect(mine.schemaVersion).toBe(22);
  expect(mine.records).toHaveLength(61);
  expect(mine.records.find((x) => x.kind === 'emailDeliveries')!.items).toHaveLength(6);
  expect(
    (await additionalAccountData(otherId)).records.find((x) => x.kind === 'emailDeliveries')!.items,
  ).toEqual([]);
  expect(JSON.stringify(mine.records.filter((x) => x.kind.startsWith('email')))).not.toContain(
    'recipientHash',
  );
});
const bounce = (deliveryId: string, type: 'hard' | 'soft' | 'complaint' = 'hard') => ({
  eventId: randomUUID(),
  deliveryId,
  type,
  occurredAt: new Date().toISOString(),
});
const postBounce = (
  body: ReturnType<typeof bounce>,
  stamp = String(Math.floor(Date.now() / 1000)),
  signature = bounceSignature(stamp, body),
) =>
  admin
    .post(path + '/email/bounces')
    .set('X-Hommik-Timestamp', stamp)
    .set('X-Hommik-Signature', signature)
    .send(body);
it('authenticates, deduplicates and bounds bounce events without downgrading a hard bounce', async () => {
  await sendTemplateEmail({ to: email, userId, content: reset() });
  const row = await db.emailDelivery.findFirstOrThrow({ where: { userId } }),
    body = bounce(row.id, 'soft');
  const first = await postBounce(body).expect(202);
  emailEndpoints[4]!.response!.parse(first.body);
  expect(first.body).toMatchObject({ accepted: true, duplicate: false });
  expect((await postBounce(body).expect(202)).body.duplicate).toBe(true);
  await postBounce({ ...body, type: 'hard' }).expect(409);
  await postBounce(bounce(row.id), '1000000000').expect(401);
  await postBounce(bounce(row.id), undefined, 'v1=' + '0'.repeat(64)).expect(401);
  expect((await postBounce(bounce(randomUUID())).expect(202)).body.accepted).toBe(false);
  await postBounce(bounce(row.id, 'hard')).expect(202);
  await postBounce(bounce(row.id, 'soft')).expect(202);
  expect((await db.emailDelivery.findUniqueOrThrow({ where: { id: row.id } })).lastError).toBe(
    'HARD_BOUNCE',
  );
  config.SMTP_BOUNCE_SECRET = '';
  await postBounce(body).expect(503);
});
it('suppresses bounced/complaining recipients including transactional mail until audited release', async () => {
  await sendTemplateEmail({ to: email, userId, content: reset() });
  const delivery = await db.emailDelivery.findFirstOrThrow({ where: { userId } });
  await postBounce(bounce(delivery.id, 'complaint')).expect(202);
  const settings = await user
    .put(path + '/me/email-settings')
    .send({ categories: { alerts: true } })
    .expect(200);
  expect(settings.body).toMatchObject({ suppressed: true, available: false, reason: 'COMPLAINT' });
  vi.mocked(smtpProvider.send).mockClear();
  expect(await sendTemplateEmail({ to: email, userId, content: reset() })).toBe(false);
  expect(smtpProvider.send).not.toHaveBeenCalled();
  const list = await admin.get(path + '/admin/email/suppressions?reason=complaint').expect(200);
  emailEndpoints[6]!.response!.parse(list.body);
  const row = await db.emailSuppression.findFirstOrThrow({ where: { userId } });
  await admin.delete(path + '/admin/email/suppressions/' + row.id).expect(204);
  await admin.delete(path + '/admin/email/suppressions/' + row.id).expect(204);
  expect(
    await db.adminAudit.findFirst({
      where: { actorId: adminId, action: 'DELETE /admin/email/suppressions/:id', targetId: row.id },
    }),
  ).not.toBeNull();
  expect(await sendTemplateEmail({ to: email, userId, content: reset() })).toBe(true);
});
it('fences concurrent producer retries, retries transient SMTP failures and records permanent failure', async () => {
  const input = {
    to: email,
    userId,
    content: reset(),
    messageId: '<stable-' + randomUUID() + '@hommik.test>',
  };
  await Promise.all([sendTemplateEmail(input), sendTemplateEmail(input)]);
  expect(smtpProvider.send).toHaveBeenCalledTimes(1);
  expect(await sendTemplateEmail(input)).toBe(true);
  expect(smtpProvider.send).toHaveBeenCalledTimes(1);
  vi.mocked(smtpProvider.send).mockReset().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  expect(
    await sendTemplateEmail({ ...input, messageId: '<retry-' + randomUUID() + '@hommik.test>' }),
  ).toBe(true);
  expect(smtpProvider.send).toHaveBeenCalledTimes(2);
  vi.mocked(smtpProvider.send)
    .mockReset()
    .mockRejectedValue(new Error('Private SMTP credentials and error body'));
  expect(
    await sendTemplateEmail({ ...input, messageId: '<failure-' + randomUUID() + '@hommik.test>' }),
  ).toBe(false);
  const failed = await db.emailDelivery.findFirstOrThrow({ where: { userId, status: 'failed' } });
  expect(failed.attempts).toBe(2);
  expect(failed.lastError).toBe('SMTP_FAILED');
});
it('does not send after opt-out, account disable, a kill switch, mock mode or missing configuration', async () => {
  expect(
    await sendTemplateEmail({
      to: email,
      userId,
      content: { kind: 'alert', title: 'No consent', body: 'Do not send' },
    }),
  ).toBe(false);
  await db.user.update({ where: { id: userId }, data: { disabledAt: new Date() } });
  expect(await sendTemplateEmail({ to: email, userId, content: reset() })).toBe(false);
  await db.user.update({ where: { id: userId }, data: { disabledAt: null } });
  await db.featureFlag.create({
    data: {
      key: 'integration.email',
      environment: '*',
      scopeType: 'global',
      enabled: false,
      createdById: adminId,
    },
  });
  invalidateFeatureRules();
  expect(await sendTemplateEmail({ to: email, userId, content: reset() })).toBe(false);
  expect((await user.get(path + '/me/email-settings')).body.reason).toBe('FEATURE_DISABLED');
  config.MOCK_MODE = true;
  expect(await sendTemplateEmail({ to: email, userId, content: reset() })).toBe(false);
  expect(smtpProvider.send).not.toHaveBeenCalled();
});
it('paginates safe admin metadata and serves stale real cache after a query fails', async () => {
  for (let i = 0; i < 3; i++) await sendTemplateEmail({ to: email, userId, content: reset() });
  const first = await admin.get(path + '/admin/email/deliveries?limit=2').expect(200);
  emailEndpoints[5]!.response!.parse(first.body);
  expect(first.body.items).toHaveLength(2);
  expect(first.body.nextCursor).toBeTypeOf('string');
  const second = await admin
    .get(path + '/admin/email/deliveries?limit=2&cursor=' + first.body.nextCursor)
    .expect(200);
  expect(second.body.items).toHaveLength(1);
  expect(second.body.items[0].id).not.toBe(first.body.items[0].id);
  await db.apiCache.updateMany({
    where: { key: { startsWith: 'email:reports:deliveries:' } },
    data: { expiresAt: new Date(0) },
  });
  vi.spyOn(db.emailDelivery, 'findMany').mockRejectedValue(new Error('Database query failed'));
  const stale = await admin.get(path + '/admin/email/deliveries?limit=2').expect(200);
  expect(stale.body.stale).toBe(true);
  expect(JSON.stringify(stale.body)).not.toContain('recipientHash');
});
it('excludes fixture rows from real mode and loads mock rows only when explicitly selected', async () => {
  await expect(loadEmailFixtures()).rejects.toThrow('explicit');
  config.MOCK_MODE = true;
  await loadEmailFixtures();
  const mock = await admin.get(path + '/admin/email/deliveries').expect(200);
  expect(mock.body.items.some((x: { id: string }) => x.id === raw.deliveries.items[0]!.id)).toBe(
    true,
  );
  config.MOCK_MODE = false;
  const real = await admin.get(path + '/admin/email/deliveries').expect(200);
  expect(real.body.items.some((x: { id: string }) => x.id === raw.deliveries.items[0]!.id)).toBe(
    false,
  );
});
it('expires delivery/suppression/receipt metadata and cascades requester records on erasure', async () => {
  await sendTemplateEmail({ to: email, userId, content: reset() });
  const row = await db.emailDelivery.findFirstOrThrow({ where: { userId } });
  await postBounce(bounce(row.id)).expect(202);
  await db.emailDelivery.update({ where: { id: row.id }, data: { expiresAt: new Date(0) } });
  await db.emailSuppression.updateMany({ where: { userId }, data: { expiresAt: new Date(0) } });
  const result = await emailRetention();
  expect(result.deliveries).toBeGreaterThan(0);
  expect(await db.emailBounceReceipt.count({ where: { deliveryId: row.id } })).toBe(0);
  expect(await db.emailSuppression.count({ where: { userId } })).toBe(0);
  const temporary = await db.user.create({
    data: { email: prefix + 'erase@hommik.test', displayName: 'Erase', passwordHash: 'no-login' },
  });
  await db.emailPreference.create({ data: { userId: temporary.id } });
  await db.emailDelivery.create({
    data: {
      key: emailHash(randomUUID()),
      recipientHash: recipientHash(temporary.email),
      userId: temporary.id,
      template: 'reset',
      language: 'et',
      status: 'failed',
      expiresAt: new Date(Date.now() + 10000),
    },
  });
  await db.user.delete({ where: { id: temporary.id } });
  expect(await db.emailPreference.count({ where: { userId: temporary.id } })).toBe(0);
  expect(await db.emailDelivery.count({ where: { userId: temporary.id } })).toBe(0);
});
