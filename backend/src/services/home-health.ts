import { db } from '../db/client.js';
import { integrationEncryptionAvailable } from './integration-crypto.js';
import { homeOrigin } from './home-connections.js';
export async function homeHealth() {
  return Promise.all(
    (['homeassistant', 'shelly'] as const).map(async (kind) => {
      const row = await db.homeIntegration.aggregate({
          where: { kind, ...homeOrigin() },
          _max: { lastSuccessAt: true, updatedAt: true },
          _count: { id: true },
        }),
        recent = await db.homeIntegration.count({
          where: {
            kind,
            ...homeOrigin(),
            connected: true,
            lastSuccessAt: { gt: new Date(Date.now() - 90000) },
          },
        });
      return {
        id: kind === 'shelly' ? 'shelly-lan' : 'homeassistant',
        name: kind === 'shelly' ? 'Shelly LAN bridge' : 'Home Assistant',
        attribution:
          kind === 'shelly'
            ? 'Shelly local RPC; user-owned devices'
            : 'User-owned Home Assistant instance',
        licenseUrl:
          kind === 'shelly'
            ? 'https://shelly-api-docs.shelly.cloud/gen2/'
            : 'https://www.home-assistant.io/',
        configured: integrationEncryptionAvailable() && row._count.id > 0,
        available: integrationEncryptionAvailable() && recent > 0,
        lastAttemptAt: row._max.updatedAt?.toISOString() ?? null,
        lastSuccessAt: row._max.lastSuccessAt?.toISOString() ?? null,
        lastError: !integrationEncryptionAvailable()
          ? 'ENCRYPTION_NOT_CONFIGURED'
          : row._count.id === 0
            ? 'NOT_CONNECTED'
            : recent === 0
              ? 'NO_RECENT_OBSERVATION'
              : null,
      };
    }),
  );
}
