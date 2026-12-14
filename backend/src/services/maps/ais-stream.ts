import WebSocket from 'ws';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { withCircuit, circuitStatus } from '../../lib/circuit.js';
import { logger } from '../../logger.js';
import { GULF, insideBox } from './geo.js';
import { saveObservations, type Observation } from './store.js';
import { recordSource } from './sources.js';
import { putTraffic, purgeTraffic, trafficPositions } from './traffic.js';
import mids from '../../../prisma/data/maritime-mids.json' with { type: 'json' };
import { evaluateFeature } from '../flags/index.js';
type AisUpdate = {
  mmsi: string;
  name: string | null;
  shipType: number | null;
  position: {
    lat: number;
    lon: number;
    speed: number | null;
    course: number | null;
    heading: number | null;
    at: Date;
  } | null;
};
const allocations: Record<string, { iso2: string | null; name: string }> = mids.allocations;
export function parseAis(value: unknown): AisUpdate | null {
  const parsed = z
    .object({
      MessageType: z.string(),
      MetaData: z.object({
        MMSI: z.coerce.string().optional(),
        mmsi: z.coerce.string().optional(),
        ShipName: z.string().optional(),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
        Latitude: z.number().optional(),
        Longitude: z.number().optional(),
        time_utc: z.string().optional(),
      }),
      Message: z.record(z.string(), z.unknown()),
    })
    .safeParse(value);
  if (!parsed.success) return null;
  const { MessageType: type, MetaData: meta, Message: messages } = parsed.data,
    body = z.record(z.string(), z.unknown()).safeParse(messages[type]);
  if (!body.success) return null;
  const mmsi = meta.MMSI ?? meta.mmsi ?? String(body.data.UserID ?? '');
  if (!/^[2-7]\d{8}$/.test(mmsi)) return null;
  const data = body.data,
    staticB = z.record(z.string(), z.unknown()).safeParse(data.ReportB),
    shipType =
      typeof data.Type === 'number'
        ? data.Type
        : typeof data.ShipType === 'number'
          ? data.ShipType
          : staticB.success && typeof staticB.data.ShipType === 'number'
            ? staticB.data.ShipType
            : null,
    lat = Number(data.Latitude ?? meta.latitude ?? meta.Latitude),
    lon = Number(data.Longitude ?? meta.longitude ?? meta.Longitude);
  let position: AisUpdate['position'] = null;
  if (
    type.toLowerCase().includes('position') &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    insideBox([lon, lat], [-180, -90, 180, 90])
  ) {
    const raw = meta.time_utc
        ?.replace(/ UTC$/, '')
        .replace(/ \+0000$/, 'Z')
        .replace(' ', 'T'),
      at = raw ? new Date(raw) : new Date();
    if (Number.isFinite(+at) && +at <= Date.now() + 60000 && +at >= Date.now() - 3600000) {
      const speed = Number(data.Sog),
        course = Number(data.Cog),
        heading = Number(data.TrueHeading);
      position = {
        lat,
        lon,
        at,
        speed: Number.isFinite(speed) && speed >= 0 && speed < 102.3 ? speed : null,
        course: Number.isFinite(course) && course >= 0 && course < 360 ? course : null,
        heading: Number.isFinite(heading) && heading >= 0 && heading < 360 ? heading : null,
      };
    }
  }
  if (!position && shipType === null) return null;
  return {
    mmsi,
    name: typeof data.Name === 'string' ? data.Name.trim() : (meta.ShipName?.trim() ?? null),
    shipType,
    position,
  };
}
function geo(row: AisUpdate): Observation | null {
  const p = row.position;
  if (!p) return null;
  return {
    externalId: row.mmsi,
    title: row.name ?? `MMSI ${row.mmsi}`,
    geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    severity: 0,
    startedAt: p.at,
    endedAt: p.at,
    updatedAt: p.at,
    expiresAt: new Date(+p.at + 3600000),
    source: 'aisstream',
    sourceUrl: 'https://aisstream.io/',
    countries: [],
    data: {
      mmsi: row.mmsi,
      name: row.name,
      shipType: row.shipType,
      flag: allocations[row.mmsi.slice(0, 3)]?.iso2 ?? null,
      flagAdministration: allocations[row.mmsi.slice(0, 3)]?.name ?? null,
      speedKnots: p.speed,
      course: p.course,
      heading: p.heading,
    },
  };
}
function display(row: AisUpdate) {
  const o = geo(row);
  if (o)
    putTraffic('ships', {
      type: 'Feature',
      id: row.mmsi,
      geometry: o.geometry,
      properties: {
        id: row.mmsi,
        layer: 'ships',
        title: o.title,
        severity: 0,
        startedAt: o.startedAt.toISOString(),
        updatedAt: o.updatedAt.toISOString(),
        source: o.source,
        sourceUrl: o.sourceUrl,
        data: o.data,
      },
    });
}
export async function purgeAis(now = new Date()) {
  purgeTraffic('ships', new Date(+now - 3600000));
  purgeTraffic('flights', new Date(+now - 300000));
  return databaseWrite(() =>
    db.$transaction([
      db.geoEvent.deleteMany({
        where: { layer: 'ships', updatedAt: { lt: new Date(+now - 3600000) } },
      }),
      db.aisVessel.deleteMany({
        where: {
          OR: [
            { positionAt: { lt: new Date(+now - 3600000) } },
            { positionAt: null, updatedAt: { lt: new Date(+now - 3600000) } },
          ],
        },
      }),
      db.shipPresence.deleteMany({ where: { lastSeenAt: { lt: new Date(+now - 25 * 3600000) } } }),
      db.geoEvent.deleteMany({
        where: { layer: 'flights', updatedAt: { lt: new Date(+now - 86400000) } },
      }),
    ]),
  );
}
export class AisService {
  private socket: WebSocket | undefined;
  private stopped = true;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private pulse: ReturnType<typeof setInterval> | undefined;
  private flagTimer: ReturnType<typeof setInterval> | undefined;
  private socketAllowed = false;
  private backoff = 1000;
  private alive = true;
  private flushing = false;
  private latest = new Map<string, AisUpdate>();
  private dirty = new Map<string, AisUpdate>();
  constructor(
    private readonly factory: () => WebSocket = () =>
      new WebSocket('wss://stream.aisstream.io/v0/stream', {
        handshakeTimeout: 8000,
        maxPayload: 1000000,
        perMessageDeflate: true,
      }),
  ) {}
  accept(value: unknown) {
    const row = parseAis(value);
    if (!row) return false;
    const old = this.latest.get(row.mmsi),
      merged = {
        ...row,
        name: row.name || old?.name || null,
        shipType: row.shipType ?? old?.shipType ?? null,
        position:
          row.position && (!old?.position || +row.position.at >= +old.position.at)
            ? row.position
            : (old?.position ?? null),
      };
    this.latest.set(row.mmsi, merged);
    this.dirty.set(row.mmsi, merged);
    display(merged);
    return true;
  }
  async flush() {
    if (this.flushing) return;
    this.flushing = true;
    try {
      for (const [id, row] of this.latest)
        if (!row.position || +row.position.at < Date.now() - 3600000) {
          this.latest.delete(id);
          this.dirty.delete(id);
        }
      const updates = [...this.dirty.values()];
      for (let offset = 0; offset < updates.length; offset += 100) {
        const batch = updates.slice(offset, offset + 100);
        await databaseWrite(() =>
          db.$transaction(
            async (tx) => {
              for (const row of batch) {
                const p = row.position;
                if (!p) continue;
                const data = {
                  name: row.name,
                  shipType: row.shipType,
                  flag: allocations[row.mmsi.slice(0, 3)]?.iso2 ?? null,
                  heading: p.heading,
                  lat: p.lat,
                  lon: p.lon,
                  speedKnots: p.speed,
                  course: p.course,
                  positionAt: p.at,
                  origin: 'real',
                };
                await tx.aisVessel.upsert({
                  where: { mmsi: row.mmsi },
                  create: { mmsi: row.mmsi, ...data },
                  update: data,
                });
                if (insideBox([p.lon, p.lat], GULF)) {
                  const hour = new Date(Math.floor(+p.at / 3600000) * 3600000);
                  await tx.shipPresence.upsert({
                    where: { mmsi_hour: { mmsi: row.mmsi, hour } },
                    create: {
                      mmsi: row.mmsi,
                      hour,
                      shipType: row.shipType,
                      lastSeenAt: p.at,
                      origin: data.origin,
                    },
                    update: { shipType: row.shipType, lastSeenAt: p.at },
                  });
                }
                if (row.shipType !== null)
                  await tx.shipPresence.updateMany({
                    where: { mmsi: row.mmsi, shipType: null },
                    data: { shipType: row.shipType },
                  });
              }
            },
            { timeout: 30000, maxWait: 30000 },
          ),
        );
        await saveObservations(
          'ships',
          batch.flatMap((r) => {
            const o = geo(r);
            return o ? [o] : [];
          }),
        );
        for (const row of batch) if (this.dirty.get(row.mmsi) === row) this.dirty.delete(row.mmsi);
      }
    } finally {
      this.flushing = false;
    }
  }
  private async connected(connected: boolean) {
    const prior = await db.dataSourceState.findUnique({ where: { id: 'aisstream' } }),
      stats = z
        .object({ connected: z.boolean(), coverageSince: z.string().nullable() })
        .safeParse(prior?.stats);
    await recordSource('aisstream', connected, connected ? null : 'STREAM_DISCONNECTED');
    await databaseWrite(() =>
      db.dataSourceState.update({
        where: { id: 'aisstream' },
        data: {
          stats: {
            connected,
            coverageSince: connected
              ? stats.success && stats.data.connected
                ? stats.data.coverageSince
                : new Date().toISOString()
              : null,
            vessels: trafficPositions('ships').size,
          },
        },
      }),
    );
  }
  private connect() {
    if (this.stopped || !this.socketAllowed) return;
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.CONNECTING || this.socket.readyState === WebSocket.OPEN)
    )
      return;
    const circuit = circuitStatus().find((s) => s.provider === 'stream.aisstream.io');
    if (circuit?.retryAt && Date.parse(circuit.retryAt) > Date.now()) {
      this.retry = setTimeout(
        () => this.connect(),
        Math.max(1000, Date.parse(circuit.retryAt) - Date.now()),
      );
      this.retry.unref();
      return;
    }
    const socket = this.factory();
    this.socket = socket;
    this.alive = true;
    socket.on('open', () => {
      void withCircuit('https://stream.aisstream.io', async () => true).catch(() => undefined);
      socket.send(
        JSON.stringify({
          APIKey: config.AISSTREAM_KEY,
          BoundingBoxes: [
            [
              [-90, -180],
              [90, 180],
            ],
          ],
          FilterMessageTypes: [
            'PositionReport',
            'StandardClassBPositionReport',
            'ExtendedClassBPositionReport',
            'ShipStaticData',
            'StaticDataReport',
          ],
        }),
      );
      void this.connected(true).catch(() =>
        logger.warn({ source: 'aisstream' }, 'AIS health update failed'),
      );
    });
    socket.on('message', (raw) => {
      if (!this.socketAllowed || socket !== this.socket) return;
      try {
        const value = JSON.parse(raw.toString()) as unknown;
        if (value && typeof value === 'object' && ('error' in value || 'Error' in value)) {
          this.stopped = true;
          void recordSource('aisstream', false, 'SUBSCRIPTION_REJECTED');
          socket.close();
          return;
        }
        if (this.accept(value)) this.backoff = 1000;
      } catch {
        logger.warn({ source: 'aisstream' }, 'Invalid AIS frame ignored');
      }
    });
    socket.on('pong', () => {
      this.alive = true;
    });
    socket.on('error', () => {
      if (!this.socketAllowed || this.stopped) {
        socket.terminate();
        return;
      }
      void withCircuit('https://stream.aisstream.io', async () => {
        throw new Error('WEBSOCKET_UNAVAILABLE');
      }).catch(() => undefined);
      socket.terminate();
    });
    socket.on('close', () => {
      void this.connected(false).catch(() => undefined);
      if (!this.stopped) {
        this.retry = setTimeout(() => this.connect(), this.backoff + randomJitter());
        this.retry.unref();
        this.backoff = Math.min(60000, this.backoff * 2);
      }
    });
  }
  async start() {
    if (!this.stopped) return;
    const stored = await db.aisVessel.findMany({
      where: { positionAt: { gte: new Date(Date.now() - 3600000) }, origin: 'real' },
    });
    for (const r of stored)
      if (r.lat !== null && r.lon !== null && r.positionAt) {
        const row = {
          mmsi: r.mmsi,
          name: r.name,
          shipType: r.shipType,
          position: {
            lat: r.lat,
            lon: r.lon,
            at: r.positionAt,
            speed: r.speedKnots,
            course: r.course,
            heading: r.heading,
          },
        };
        this.latest.set(r.mmsi, row);
        display(row);
      }
    if (!config.AISSTREAM_KEY) {
      await recordSource('aisstream', false, 'KEY_NOT_CONFIGURED');
      return;
    }
    this.stopped = false;
    await this.refreshFeatureRules();
    this.flagTimer = setInterval(() => {
      void this.refreshFeatureRules().catch(() => this.socket?.terminate());
    }, 5000);
    this.flagTimer.unref();
    this.timer = setInterval(() => {
      void this.flush()
        .then(() => purgeAis())
        .catch(() => logger.warn({ source: 'aisstream' }, 'AIS persistence failed'));
    }, 300000);
    this.timer.unref();
    this.pulse = setInterval(() => {
      purgeTraffic('ships', new Date(Date.now() - 3600000));
      if (this.socket?.readyState === WebSocket.OPEN) {
        if (!this.alive) this.socket.terminate();
        else {
          this.alive = false;
          this.socket.ping();
        }
      }
    }, 25000);
    this.pulse.unref();
  }
  stop() {
    this.stopped = true;
    if (this.retry) clearTimeout(this.retry);
    if (this.timer) clearInterval(this.timer);
    if (this.pulse) clearInterval(this.pulse);
    if (this.flagTimer) clearInterval(this.flagTimer);
    this.socketAllowed = false;
    this.socket?.terminate();
    this.latest.clear();
    this.dirty.clear();
  }
  private async refreshFeatureRules() {
    if (this.stopped) return;
    const decisions = await Promise.all(
      ['layer.ships', 'integration.ais'].map((key) => evaluateFeature(key, {})),
    );
    this.socketAllowed = decisions.every((row) => row.decision.enabled);
    if (!this.socketAllowed) {
      if (this.retry) clearTimeout(this.retry);
      this.socket?.terminate();
    } else this.connect();
  }
}
const randomJitter = () => Math.floor(Math.random() * 250);
export const ais = new AisService();
