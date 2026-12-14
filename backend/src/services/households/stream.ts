import { z } from 'zod';
import { db } from '../../db/client.js';
import { dataMeta } from '../../lib/data.js';
import { logger } from '../../logger.js';
import { householdStreamSchemas } from '../../api/household-types.js';
import { publishStream, publishDeviceStream } from '../stream.js';
import { invalidateDeviceFeeds } from '../device-feed-updates.js';
type Resource = z.infer<(typeof householdStreamSchemas)['household.updated']>['resource'];
export async function householdChanged(
  householdId: string,
  resource: Resource,
  id: string,
  options: {
    reset?: boolean;
    users?: string[];
    devices?: { id: string; generation: number }[];
  } = {},
) {
  try {
    const members = await db.householdMember.findMany({
        where: { householdId },
        select: { userId: true },
      }),
      allowed = new Set(members.map((m) => m.userId)),
      users = new Set([...allowed, ...(options.users ?? [])]),
      bindings = await db.householdDevice.findMany({
        where: { householdId },
        include: { device: { select: { id: true, ownerId: true, generation: true } } },
      });
    const devices = new Map([
        ...(options.devices ?? []).map((d) => [d.id, d] as const),
        ...bindings
          .filter((b) => b.userId === b.device.ownerId && allowed.has(b.userId))
          .map((b) => [b.device.id, b.device] as const),
      ]),
      payload = { householdId, resource, id, reset: options.reset ?? false, ...dataMeta() };
    for (const userId of users) await invalidateDeviceFeeds('household', userId);
    await Promise.allSettled(
      [...users].map((userId) =>
        publishStream('household.updated', payload, undefined, 'real', userId),
      ),
    );
    await Promise.allSettled(
      [...devices.values()].map((device) =>
        publishDeviceStream('device.household.updated', payload, device.id, device.generation),
      ),
    );
  } catch (error) {
    logger.error({ err: error, householdId }, 'Household stream delivery failed');
  }
}
