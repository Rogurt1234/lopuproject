import { appendMessage } from './stream-write.js';
import { setTimeout as delay } from 'node:timers/promises';
import { databaseWrite } from '../db/write.js';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import type { StreamMessage } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { logger } from '../logger.js';
import { singleFlight } from './cache.js';
import { streamSchemas, tickSchema, type StreamType } from '../api/v3-schemas.js';
import { queryBox } from './maps/geo.js';
import { trafficRevision } from './maps/traffic.js';
import { layerCollection } from './maps/layers.js';
import { permittedPriceTick, marketSafeNotification } from './market-policy.js';
import { upgradeCachedArticles } from '../lib/cached-articles.js';
import { streamOrigin, brokerStreamOrigin, matchesStreamOrigin } from './stream-origin.js';
import { within } from '../lib/deadline.js';
import { subscribedTo } from './stream-topics.js';
export { streamOrigin };
const bus = new EventEmitter();
bus.setMaxListeners(0);
let clients = 0;
const responses = new Set<Response>();
const recipients = new Map<Response, string>();
const deviceRecipients = new Map<Response, string>();
const sessionRecipients = new Map<Response, string>();
export const streamClientCount = () => clients;
let brokerTimer: ReturnType<typeof setInterval> | undefined,
  brokerBusy = false,
  brokerCursor = 0,
  brokerCycles = 0;
let brokerPending: Promise<void> | undefined;
function emitMessage(message: StreamMessage) {
  if (!brokerTimer) bus.emit('message', message);
}
export async function startStreamBroker() {
  if (brokerTimer) return async () => {};
  brokerCursor = await db.streamMessage
    .aggregate({ _max: { id: true } })
    .then((row) => row._max.id ?? 0)
    .catch(() => 0);
  brokerTimer = setInterval(() => {
    if (brokerBusy) return;
    brokerBusy = true;
    brokerPending = (async () => {
      if (!clients) {
        brokerCursor = (await db.streamMessage.aggregate({ _max: { id: true } }))._max.id ?? 0;
        return;
      }
      const messages = await db.streamMessage.findMany({
        where: { id: { gt: brokerCursor }, ...brokerStreamOrigin() },
        orderBy: { id: 'asc' },
        take: 500,
      });
      for (const message of messages) {
        bus.emit('message', message);
        brokerCursor = message.id;
      }
      if (++brokerCycles % 4 === 0 && sessionRecipients.size) {
        const cohort = [...sessionRecipients.entries()],
          ids = [...new Set(cohort.map(([, id]) => id))],
          valid = new Set(
            (
              await db.session.findMany({
                where: { id: { in: ids }, expiresAt: { gt: new Date() } },
                select: { id: true },
              })
            ).map((s) => s.id),
          );
        for (const [response, id] of cohort)
          if (sessionRecipients.get(response) === id && !valid.has(id)) response.end();
      }
      if (brokerCycles % 4 === 0 && deviceRecipients.size) {
        const disabled = new Set(
          (
            await db.device.findMany({
              where: {
                id: { in: [...new Set(deviceRecipients.values())] },
                owner: { disabledAt: { not: null } },
              },
              select: { id: true },
            })
          ).map((row) => row.id),
        );
        for (const [response, id] of deviceRecipients) if (disabled.has(id)) response.end();
      }
    })()
      .catch((error) => logger.error({ err: error }, 'Stream broker poll failed'))
      .finally(() => {
        brokerBusy = false;
      });
  }, config.SSE_BROKER_MS);
  brokerTimer.unref();
  return async () => {
    clearInterval(brokerTimer);
    brokerTimer = undefined;
    await brokerPending;
  };
}
export function closeDeviceStreams(id: string) {
  for (const [response, deviceId] of deviceRecipients) if (id === deviceId) response.end();
}
export async function publishDeviceStream(
  type: Extract<
    StreamType,
    `device.${string}` | `setup.${string}` | 'profile.changed' | 'feed.updated'
  >,
  payload: unknown,
  deviceId: string,
  generation: number,
) {
  const parsed = streamSchemas[type].parse(payload);
  const message = await appendMessage({
    type,
    payload: parsed as Prisma.InputJsonValue,
    recipientDeviceId: deviceId,
    deviceGeneration: generation,
    origin: 'real',
  });
  emitMessage(message);
  return message;
}
export function closeUserStreams(userId: string) {
  for (const [response, id] of recipients) if (id === userId) response.end();
}
export function closeStreams() {
  for (const response of responses) response.end();
}
export async function publishStream(
  type: StreamType,
  payload: unknown,
  symbol?: string,
  origin: 'real' | 'fixture' = 'real',
  recipientUserId?: string,
) {
  if (
    type.startsWith('device.') ||
    type.startsWith('setup.') ||
    ['profile.changed', 'feed.updated', 'positions.updated'].includes(type)
  )
    throw new Error('Use the scoped device or volatile position publisher');
  if (
    [
      'alert.triggered',
      'notification.unread',
      'screen.updated',
      'home.updated',
      'automation.updated',
      'household.updated',
      'calendar.updated',
    ].includes(type) &&
    !recipientUserId
  )
    throw new Error('Private streams require a recipient.');
  const parsed = streamSchemas[type].parse(payload);
  const message = await appendMessage({
    type,
    payload: parsed as Prisma.InputJsonValue,
    symbol: symbol ?? null,
    origin,
    recipientUserId: recipientUserId ?? null,
  });
  emitMessage(message);
  return message;
}
export async function publishPriceTick(
  payload: z.infer<typeof tickSchema>,
  origin: 'real' | 'fixture' = 'real',
) {
  tickSchema.parse(payload);
  if (!permittedPriceTick(payload)) return null;
  return singleFlight(`stream-tick:${payload.symbol}`, async () => {
    const previous = await db.streamMessage.findFirst({
      where: { type: 'price.tick', symbol: payload.symbol, ...streamOrigin() },
      orderBy: { id: 'desc' },
    });
    if (previous) {
      const old = tickSchema.parse(previous.payload);
      if (
        Date.now() - previous.createdAt.getTime() < 1000 ||
        Date.parse(payload.time) <= Date.parse(old.time)
      )
        return null;
    }
    return publishStream('price.tick', payload, payload.symbol, origin);
  });
}
export async function trimStream() {
  return databaseWrite(() =>
    db.streamMessage.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - config.STREAM_RETENTION_HOURS * 3600_000) } },
    }),
  );
}
export async function serveStream(req: Request, res: Response, symbols: string[]) {
  const topics =
    req.device?.ownerId === null
      ? new Set(['device'])
      : req.query.topics
        ? new Set(
            String(req.query.topics)
              .split(',')
              .map((value) => value.trim()),
          )
        : null;
  const featureSubject = req.device
    ? { deviceId: req.device.id }
    : req.user
      ? { userId: req.user.id }
      : {};
  const viewport = queryBox(req.query.bbox ? String(req.query.bbox) : undefined),
    zoom = Number(req.query.zoom ?? 5);
  const originWhere = streamOrigin();
  const device = req.device;
  const deviceStillCurrent = async () => {
    if (!device) return true;
    let current;
    try {
      current = await within(
        db.device.findUnique({
          where: { id: device.id },
          select: { ownerId: true, generation: true },
        }),
        1500,
      );
    } catch {
      throw new AppError(
        503,
        'UPSTREAM_UNAVAILABLE',
        'Display ownership verification unavailable.',
      );
    }
    return Boolean(
      current && current.ownerId === device.ownerId && current.generation === device.generation,
    );
  };
  if (clients >= config.STREAM_MAX_CLIENTS)
    throw new AppError(503, 'STREAM_CAPACITY', 'Stream connection limit reached.');
  const raw = req.get('Last-Event-ID') ?? req.query.lastEventId;
  const session = req.sessionId
    ? await db.session.findUnique({ where: { id: req.sessionId }, select: { expiresAt: true } })
    : null;
  if (req.sessionId && (!session || +session.expiresAt <= Date.now()))
    throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
  const expires = session ? +session.expiresAt : Infinity;
  const cursor =
    raw === undefined
      ? undefined
      : Number(
          z
            .string()
            .regex(/^\d{1,10}$/)
            .parse(raw),
        );
  const pending: StreamMessage[] = [];
  let replaying = true,
    lastSent = 0,
    closed = false;
  let generation = req.device?.generation;
  const allowed = (message: StreamMessage) =>
    subscribedTo(message.type, topics) &&
    (!device ||
      device.ownerId !== null ||
      (message.recipientDeviceId === device.id && /^(setup\.|device\.)/.test(message.type))) &&
    matchesStreamOrigin(message.origin) &&
    (message.type !== 'price.tick' || permittedPriceTick(message.payload)) &&
    (message.recipientDeviceId === null ||
      (message.recipientDeviceId === req.device?.id &&
        (message.deviceGeneration === generation ||
          (['device.paired', 'device.unpaired'].includes(message.type) &&
            message.deviceGeneration === (generation ?? -2) + 1)))) &&
    (message.recipientUserId === null ||
      (message.recipientUserId === req.user?.id && Date.now() < expires) ||
      (message.type === 'screen.updated' && message.recipientUserId === req.device?.ownerId)) &&
    (message.symbol === null || symbols.includes(message.symbol));
  const send = async (message: StreamMessage) => {
    if (closed || res.writableEnded || message.id <= lastSent || !allowed(message)) return;
    if (
      !(await (
        await import('./flags/stream.js')
      ).streamFeatureAllowed(message.type, message.payload, featureSubject))
    )
      return;
    if (closed || res.writableEnded || message.id <= lastSent) return;
    if (message.type === 'device.broadcast') {
      const payload = streamSchemas['device.broadcast'].safeParse(message.payload);
      if (
        !payload.success ||
        !req.device ||
        !(await (
          await import('./admin/broadcasts.js')
        ).broadcastStillVisible(payload.data.broadcast.id, req.device.id, generation!))
      )
        return;
      if (closed || res.writableEnded || message.id <= lastSent) return;
    }
    if (message.type === 'event.breaking' || message.type === 'event.updated') {
      const payload = streamSchemas[message.type].safeParse(message.payload);
      if (
        !payload.success ||
        !(await db.worldEvent.findFirst({
          where: {
            id: payload.data.event.id,
            ...(await import('./admin/curation.js')).visibleEventWhere(),
          },
          select: { id: true },
        }))
      )
        return;
      if (closed || res.writableEnded || message.id <= lastSent) return;
    }
    if (res.writableLength > 256 * 1024) {
      res.end();
      return;
    }
    const type = z
      .enum(Object.keys(streamSchemas) as [StreamType, ...StreamType[]])
      .parse(message.type);
    let document = upgradeCachedArticles(message.payload);
    if (
      type === 'alert.triggered' &&
      document &&
      typeof document === 'object' &&
      !Array.isArray(document) &&
      document.notification
    )
      document = { ...document, notification: marketSafeNotification(document.notification) };
    const parsed = streamSchemas[type].safeParse(document);
    if (!parsed.success) {
      logger.warn({ id: message.id, type }, 'Invalid stored stream frame skipped');
      lastSent = message.id;
      return;
    }
    const payload = parsed.data;
    const lifecycle =
      message.recipientDeviceId === device?.id &&
      (type === 'device.paired' || type === 'device.unpaired');
    if (!lifecycle && !(await deviceStillCurrent())) {
      res.end();
      return;
    }
    if (closed || res.writableEnded || message.id <= lastSent) return;
    res.write(`id: ${message.id}\nevent: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
    lastSent = message.id;
    if (message.recipientDeviceId && message.deviceGeneration !== null)
      generation = message.deviceGeneration;
    if (type === 'device.unpaired') res.end();
  };
  let liveQueue = Promise.resolve(),
    queuedFrames = 0;
  const listener = (message: StreamMessage) => {
    if (
      device &&
      message.recipientDeviceId === device.id &&
      message.deviceGeneration !== null &&
      message.deviceGeneration >= device.generation &&
      ['device.paired', 'device.unpaired'].includes(message.type) &&
      !subscribedTo(message.type, topics) &&
      matchesStreamOrigin(message.origin)
    ) {
      res.end();
      return;
    }
    if (!allowed(message)) return;
    if (replaying) {
      if (pending.length >= 1000) {
        closed = true;
        res.end();
      } else pending.push(message);
    } else {
      if (++queuedFrames > 1000) {
        res.end();
        return;
      }
      liveQueue = liveQueue
        .then(() => send(message))
        .catch(() => {
          logger.warn({ type: message.type }, 'Stream sub-feed frame skipped');
        })
        .finally(() => {
          queuedFrames--;
        });
    }
  };
  bus.on('message', listener);
  clients++;
  responses.add(res);
  if (req.user) recipients.set(res, req.user.id);
  if (req.device) deviceRecipients.set(res, req.device.id);
  if (req.sessionId) sessionRecipients.set(res, req.sessionId);
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let positionTimer: ReturnType<typeof setInterval> | undefined;
  let transportTimer: ReturnType<typeof setInterval> | undefined;
  const close = () => {
    if (heartbeat) clearInterval(heartbeat);
    if (positionTimer) clearInterval(positionTimer);
    if (transportTimer) clearInterval(transportTimer);
    sessionRecipients.delete(res);
    closed = true;
    bus.off('message', listener);
    responses.delete(res);
    recipients.delete(res);
    deviceRecipients.delete(res);
    clients--;
  };
  res.once('close', close);
  try {
    if (closed || res.writableEnded) return;
    const [first, last] = await Promise.all([
      db.streamMessage.findFirst({ where: originWhere, orderBy: { id: 'asc' } }),
      db.streamMessage.findFirst({ where: originWhere, orderBy: { id: 'desc' } }),
    ]);
    const high = last?.id ?? 0;
    const acknowledged =
      cursor === undefined || cursor === 0 || cursor > high
        ? true
        : Boolean(
            await db.streamMessage.findFirst({
              where: { id: cursor, ...originWhere },
              select: { id: true },
            }),
          );
    if (
      cursor !== undefined &&
      cursor !== 0 &&
      (!acknowledged || cursor > high || !first || cursor < first.id - 1)
    )
      throw new AppError(
        409,
        'STREAM_CURSOR_EXPIRED',
        'Stream history expired; refresh snapshots and reconnect.',
      );
    if (!(await deviceStillCurrent()))
      throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
    if (closed || res.writableEnded) return;
    lastSent = cursor ?? high;
    res.status(200).set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write(': connected\nretry: 3000\n\n');
    heartbeat = setInterval(() => {
      if (Date.now() >= expires) {
        res.end();
        return;
      }
      if (!res.writableEnded) res.write(': heartbeat\n\n');
    }, 25000);
    heartbeat.unref();
    const resilientRead = async <T>(load: () => Promise<T>): Promise<T> => {
      let warned = false;
      for (;;) {
        if (closed || res.writableEnded || Date.now() >= expires) throw new Error('STREAM_CLOSED');
        try {
          return await load();
        } catch {
          if (!warned) {
            res.write(': data temporarily unavailable; replay will retry\n\n');
            warned = true;
          }
          await delay(1000);
        }
      }
    };
    if (cursor !== undefined) {
      let scanned = cursor;
      while (!closed) {
        const rows = await resilientRead(() =>
          db.streamMessage.findMany({
            where: {
              ...originWhere,
              id: { gt: scanned, lte: high },
              AND: [
                {
                  OR: [
                    { recipientDeviceId: null },
                    ...(req.device
                      ? [
                          {
                            recipientDeviceId: req.device.id,
                            deviceGeneration: req.device.generation,
                          },
                        ]
                      : []),
                  ],
                },
                {
                  OR: [
                    { recipientUserId: null },
                    ...(req.user ? [{ recipientUserId: req.user.id }] : []),
                    ...(req.device?.ownerId
                      ? [{ recipientUserId: req.device.ownerId, type: 'screen.updated' }]
                      : []),
                  ],
                },
                { OR: [{ symbol: null }, { symbol: { in: symbols } }] },
              ],
            },
            orderBy: { id: 'asc' },
            take: 200,
          }),
        );
        if (!rows.length) break;
        for (const row of rows) await send(row);
        scanned = rows.at(-1)!.id;
      }
    }
    while (pending.length && !closed) {
      const batch = pending.splice(0).sort((a, b) => a.id - b.id);
      for (const row of batch) await send(row);
    }
    replaying = false;
    if (req.user && !req.device && !closed && subscribedTo('notification.unread', topics)) {
      const userId = req.user.id;
      const unreadCount = await resilientRead(() =>
        db.notification.count({
          where: { userId, readAt: null },
        }),
      );
      if (!closed && !res.writableEnded)
        res.write(
          `event: notification.unread\ndata: ${JSON.stringify({ unreadCount, updatedAt: new Date().toISOString(), stale: false })}\n\n`,
        );
    }
    if (closed || res.writableEnded) return;
    if (topics && (topics.has('vehicles') || topics.has('departures'))) {
      const { transportVehicles, batchDepartures } = await import('./transport-live.js');
      const lines = req.query.lines
        ? String(req.query.lines)
            .split(',')
            .map((value) => value.trim())
        : [];
      const stopIds = req.query.stopIds
        ? String(req.query.stopIds)
            .split(',')
            .map((value) => value.trim())
        : [];
      let sending = false,
        reset = true;
      const transport = async () => {
        if (sending || closed || res.writableEnded) return;
        sending = true;
        try {
          if (!(await deviceStillCurrent())) {
            res.end();
            return;
          }
          if (Date.now() >= expires || res.writableLength > 262144) {
            res.end();
            return;
          }
          if (
            !(await (
              await import('./flags/stream.js')
            ).streamFeatureAllowed('transport.vehicles', {}, featureSubject))
          )
            return;
          if (topics.has('vehicles')) {
            const result = await transportVehicles(lines);
            const vehicles = result.vehicles.filter(
              (row) =>
                !viewport ||
                (row.lon >= viewport[0] &&
                  row.lon <= viewport[2] &&
                  row.lat >= viewport[1] &&
                  row.lat <= viewport[3]),
            );
            const payload = streamSchemas['transport.vehicles'].parse({
              vehicles,
              reset,
              updatedAt: result.updatedAt,
              stale: result.stale,
            });
            if (!closed && !res.writableEnded)
              res.write(`event: transport.vehicles\ndata: ${JSON.stringify(payload)}\n\n`);
          }
          if (topics.has('departures') && stopIds.length) {
            const payload = streamSchemas['transport.departures'].parse(
              await batchDepartures(stopIds, req.user?.id ?? req.device?.ownerId ?? undefined),
            );
            if (!closed && !res.writableEnded)
              res.write(`event: transport.departures\ndata: ${JSON.stringify(payload)}\n\n`);
          }
          reset = false;
        } catch {
          if (!closed && !res.writableEnded) res.write(': transport temporarily unavailable\n\n');
        } finally {
          sending = false;
        }
      };
      void transport();
      transportTimer = setInterval(() => void transport(), 5000);
      transportTimer.unref();
    }
    if (viewport) {
      let sending = false,
        revision = -1,
        reset = true;
      const positions = async () => {
        if (sending || closed || (revision === trafficRevision() && !reset)) return;
        sending = true;
        try {
          for (const layer of ['ships', 'flights'] as const) {
            const collection = await layerCollection(layer, { bbox: viewport, zoom });
            if (closed || res.writableEnded) return;
            if (res.writableLength > 262144) {
              res.end();
              return;
            }
            const payload = streamSchemas['positions.updated'].parse({
              layer,
              collection,
              reset,
              updatedAt: collection.updatedAt,
              stale: collection.stale,
            });
            res.write(`event: positions.updated\ndata: ${JSON.stringify(payload)}\n\n`);
          }
          revision = trafficRevision();
          reset = false;
        } catch {
          if (!closed && !res.writableEnded)
            res.write(': position sub-feed temporarily unavailable\n\n');
        } finally {
          sending = false;
        }
      };
      void positions();
      positionTimer = setInterval(() => {
        void positions();
      }, 1000);
      positionTimer.unref();
    }
  } catch (error) {
    bus.off('message', listener);
    if (res.headersSent) {
      logger.warn({ code: 'STREAM_INTERRUPTED' }, 'Stream replay interrupted');
      res.end();
    } else {
      res.off('close', close);
      responses.delete(res);
      recipients.delete(res);
      deviceRecipients.delete(res);
      sessionRecipients.delete(res);
      clients--;
      throw error;
    }
  }
}
