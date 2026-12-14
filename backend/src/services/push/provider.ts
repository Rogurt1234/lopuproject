import * as webPush from 'web-push';
import { Agent } from 'node:https';
import { config } from '../../config.js';
import { publicDestination } from '../../lib/public-url.js';
import { withOutboundDeadline } from '../../lib/deadline.js';
import { withCircuit } from '../../lib/circuit.js';
import { pushRetryAfter } from './policy.js';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { pushConfigured, pushOrigin } from './configuration.js';
export type PushResult =
  | { kind: 'accepted' | 'expired' | 'failed' }
  | { kind: 'rate-limited'; retryAfterMs: number; attempted?: boolean };
async function saveCooldown(key: string, retryAfterMs: number) {
  const now = new Date(),
    expiresAt = new Date(+now + retryAfterMs),
    payload = { until: expiresAt.toISOString() };
  try {
    await databaseWrite(() =>
      db.apiCache.upsert({
        where: { key },
        create: { key, payload, origin: pushOrigin(), fetchedAt: now, expiresAt },
        update: {},
      }),
    );
  } catch (error) {
    if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'P2002')
      throw error;
  }
  await databaseWrite(() =>
    db.apiCache.updateMany({
      where: { key, expiresAt: { lt: expiresAt } },
      data: { payload, origin: pushOrigin(), fetchedAt: now, expiresAt },
    }),
  );
}
export const pushProvider = {
  async send(
    subscription: { endpoint: string; p256dh: string; auth: string },
    payload: string,
    ttl: number,
  ): Promise<PushResult> {
    if (!pushConfigured()) return { kind: 'failed' };
    try {
      const url = new URL(subscription.endpoint),
        cooldownKey = 'push:cooldown:' + pushOrigin() + ':' + url.hostname;
      const cooldown = await db.apiCache.findUnique({ where: { key: cooldownKey } });
      if (cooldown?.origin === pushOrigin() && +cooldown.expiresAt > Date.now())
        return {
          kind: 'rate-limited',
          retryAfterMs: Math.min(3600000, Math.max(1000, +cooldown.expiresAt - Date.now())),
          attempted: false,
        };
      return await withCircuit<PushResult>(url.origin, () =>
        withOutboundDeadline<PushResult>(async (signal) => {
          const { address } = await publicDestination(subscription.endpoint, signal);
          signal.throwIfAborted();
          const agent = new Agent({
            lookup: (_host, options, callback) => {
              if (options.all) callback(null, [address]);
              else callback(null, address.address, address.family);
            },
          });
          const close = () => agent.destroy();
          signal.addEventListener('abort', close, { once: true });
          try {
            await webPush.sendNotification(
              {
                endpoint: subscription.endpoint,
                keys: { p256dh: subscription.p256dh, auth: subscription.auth },
              },
              payload,
              {
                timeout: 8000,
                agent,
                TTL: Math.min(3600, Math.max(1, ttl)),
                vapidDetails: {
                  subject: config.VAPID_SUBJECT,
                  publicKey: config.VAPID_PUBLIC_KEY,
                  privateKey: config.VAPID_PRIVATE_KEY,
                },
              },
            );
            signal.throwIfAborted();
            return { kind: 'accepted' };
          } catch (error) {
            if (error && typeof error === 'object' && 'statusCode' in error) {
              if ([404, 410].includes(Number(error.statusCode))) return { kind: 'expired' };
              if (Number(error.statusCode) === 429) {
                const headers =
                  'headers' in error && error.headers && typeof error.headers === 'object'
                    ? error.headers
                    : {};
                const retryAfterMs = pushRetryAfter(
                  'retry-after' in headers ? headers['retry-after'] : undefined,
                );
                await saveCooldown(cooldownKey, retryAfterMs).catch(() => undefined);
                return { kind: 'rate-limited', retryAfterMs, attempted: true };
              }
            }
            throw error;
          } finally {
            signal.removeEventListener('abort', close);
            agent.destroy();
          }
        }),
      );
    } catch {
      return { kind: 'failed' };
    }
  },
};
