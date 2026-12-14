import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { translationOrigin } from './policy.js';
const budget = z.object({ nextSlotAt: z.number(), blockedUntil: z.number() }).strict();
const key = (provider: string) => 'translation:budget:' + translationOrigin() + ':' + provider;
export async function reserveTranslationSlot(provider: string, deadline: number) {
  const slot = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.administrationLock.upsert({
        where: { id: 'translation-budget:' + provider },
        create: { id: 'translation-budget:' + provider, revision: 1 },
        update: { revision: { increment: 1 } },
      });
      const now = Date.now(),
        old = await tx.apiCache.findUnique({ where: { key: key(provider) } }),
        parsed = budget.safeParse(old?.payload),
        previous = parsed.success ? parsed.data : { nextSlotAt: 0, blockedUntil: 0 },
        at = Math.max(now, previous.nextSlotAt, previous.blockedUntil);
      if (at >= deadline) throw new Error('TRANSLATION_BUDGET_EXHAUSTED');
      const payload = { nextSlotAt: at + 1000, blockedUntil: previous.blockedUntil },
        data = {
          payload,
          fetchedAt: new Date(),
          expiresAt: new Date(Math.max(payload.nextSlotAt, payload.blockedUntil) + 60000),
          origin: translationOrigin(),
        };
      await tx.apiCache.upsert({
        where: { key: key(provider) },
        create: { key: key(provider), ...data },
        update: data,
      });
      return at;
    }),
  );
  const wait = slot - Date.now();
  if (wait > 0) await delay(wait);
  const row = await db.apiCache.findUnique({ where: { key: key(provider) } }),
    parsed = budget.safeParse(row?.payload);
  if (Date.now() >= deadline || (parsed.success && parsed.data.blockedUntil > Date.now()))
    throw new Error('TRANSLATION_PROVIDER_COOLDOWN');
}
export async function translationCooldown(provider: string, value: string | null) {
  const numeric = Number(value),
    until =
      value === null
        ? Date.now() + 60000
        : Number.isFinite(numeric)
          ? Date.now() + numeric * 1000
          : Date.parse(value),
    blockedUntil =
      Date.now() +
      Math.max(1000, Math.min(365 * 86400000, Number.isFinite(until) ? until - Date.now() : 60000));
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.administrationLock.upsert({
        where: { id: 'translation-budget:' + provider },
        create: { id: 'translation-budget:' + provider, revision: 1 },
        update: { revision: { increment: 1 } },
      });
      const old = await tx.apiCache.findUnique({ where: { key: key(provider) } }),
        parsed = budget.safeParse(old?.payload),
        payload = {
          nextSlotAt: Math.max(parsed.success ? parsed.data.nextSlotAt : 0, blockedUntil),
          blockedUntil: Math.max(parsed.success ? parsed.data.blockedUntil : 0, blockedUntil),
        },
        data = {
          payload,
          origin: translationOrigin(),
          fetchedAt: new Date(),
          expiresAt: new Date(Math.max(payload.nextSlotAt, payload.blockedUntil) + 60000),
        };
      await tx.apiCache.upsert({
        where: { key: key(provider) },
        create: { key: key(provider), ...data },
        update: data,
      });
    }),
  );
}
