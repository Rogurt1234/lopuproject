import type { z } from 'zod';
import { streamComponentName } from './documentation-types.js';
export function openApiStreamCatalog(events: Record<string, z.ZodType>) {
  return {
    path: '/api/v1/stream' as const,
    heartbeatSeconds: 25 as const,
    cursor: {
      header: 'Last-Event-ID' as const,
      query: 'lastEventId' as const,
      pattern: '^\\d{1,10}$' as const,
      expiredStatus: 409 as const,
      expiredCode: 'STREAM_CURSOR_EXPIRED' as const,
    },
    events: Object.fromEntries(
      Object.keys(events).map((name) => [
        name,
        {
          payload: { $ref: '#/components/schemas/' + streamComponentName(name) },
          delivery: ['positions.updated', 'transport.vehicles', 'transport.departures'].includes(
            name,
          )
            ? 'volatile'
            : 'durable',
          audience:
            name.startsWith('device.') ||
            name.startsWith('setup.') ||
            ['profile.changed', 'feed.updated'].includes(name)
              ? 'device'
              : [
                    'notification.unread',
                    'screen.updated',
                    'transport.departures',
                    'alert.triggered',
                    'home.updated',
                    'automation.updated',
                    'household.updated',
                    'calendar.updated',
                  ].includes(name)
                ? 'user'
                : 'public',
        },
      ]),
    ),
  };
}
