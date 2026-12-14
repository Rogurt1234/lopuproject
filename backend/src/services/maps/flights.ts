import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { provider } from './provider.js';
import { observationsSchema } from './hazards.js';
import { insideBox } from './geo.js';
import type { BBox } from '../../api/v4-types.js';
import type { Observation } from './store.js';
import { replaceTraffic } from './traffic.js';
import { publicFetch } from '../../lib/public-url.js';
export function parseFlights(value: unknown, box: BBox = [-180, -90, 180, 90]): Observation[] {
  const data = z
    .object({ time: z.number(), states: z.array(z.array(z.unknown())).nullable() })
    .parse(value);
  return (data.states ?? []).flatMap((row) => {
    const [
      icao,
      callsign,
      country,
      positionAt,
      ,
      lon,
      lat,
      altitude,
      onGround,
      velocity,
      track,
      ,
      ,
      geoAltitude,
      squawk,
      ,
      ,
      category,
    ] = row;
    if (
      typeof icao !== 'string' ||
      typeof lon !== 'number' ||
      typeof lat !== 'number' ||
      typeof positionAt !== 'number' ||
      !insideBox([lon, lat], box) ||
      data.time - positionAt > 300 ||
      positionAt > data.time + 60
    )
      return [];
    const at = new Date(positionAt * 1000);
    return [
      {
        externalId: `${icao}:${at.toISOString()}`,
        title: typeof callsign === 'string' ? callsign.trim() || icao : icao,
        geometry: { type: 'Point' as const, coordinates: [lon, lat] as [number, number] },
        severity: ['7500', '7600', '7700'].includes(String(squawk)) ? 90 : 0,
        startedAt: at,
        endedAt: at,
        updatedAt: at,
        expiresAt: new Date(+at + 300000),
        source: 'opensky',
        sourceUrl: 'https://opensky-network.org/',
        data: {
          icao24: icao,
          callsign: typeof callsign === 'string' ? callsign.trim() : null,
          originCountry: typeof country === 'string' ? country : null,
          altitudeM:
            typeof geoAltitude === 'number'
              ? geoAltitude
              : typeof altitude === 'number'
                ? altitude
                : null,
          onGround: typeof onGround === 'boolean' ? onGround : null,
          speedMs: typeof velocity === 'number' ? velocity : null,
          heading: typeof track === 'number' ? track : null,
          squawk: typeof squawk === 'string' ? squawk : null,
          category: typeof category === 'number' ? category : null,
          live: true,
        },
      },
    ];
  });
}
let authToken: { value: string; expires: number } | undefined;
async function headers(): Promise<Record<string, string>> {
  if (!config.OPENSKY_CLIENT_ID || !config.OPENSKY_CLIENT_SECRET) return {};
  if (authToken && authToken.expires > Date.now() + 30000)
    return { Authorization: 'Bearer ' + authToken.value };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await publicFetch(
        'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token',
        {
          method: 'POST',
          signal: AbortSignal.timeout(config.MAP_HTTP_TIMEOUT_MS),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: config.OPENSKY_CLIENT_ID,
            client_secret: config.OPENSKY_CLIENT_SECRET,
          }),
        },
      );
      if (!r.ok) throw new Error('OPENSKY_AUTH_FAILED');
      const data = z
        .object({ access_token: z.string(), expires_in: z.number().default(1800) })
        .parse(await r.json());
      authToken = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
      return { Authorization: 'Bearer ' + data.access_token };
    } catch {
      if (attempt) throw new Error('OPENSKY_AUTH_FAILED');
      await delay(250);
    }
  }
  return {};
}
export async function reserveFlightRequest(now = new Date()) {
  const day = now.toISOString().slice(0, 10),
    authenticated = Boolean(config.OPENSKY_CLIENT_ID && config.OPENSKY_CLIENT_SECRET),
    max = authenticated ? 1000 : 100,
    interval = Math.max(60000, Math.ceil(86400000 / max));
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.dataSourceState.updateMany({
        where: { id: 'opensky', OR: [{ requestDay: null }, { requestDay: { not: day } }] },
        data: { requestDay: day, requestCount: 0 },
      });
      const claim = await tx.dataSourceState.updateMany({
        where: {
          id: 'opensky',
          requestDay: day,
          requestCount: { lt: max },
          OR: [{ nextRequestAt: null }, { nextRequestAt: { lte: now } }],
        },
        data: { requestCount: { increment: 1 }, nextRequestAt: new Date(+now + interval) },
      });
      return claim.count === 1;
    }),
  );
}
export async function flights(_input?: BBox) {
  const result = await provider(
    'opensky',
    'layer:flights:global',
    60000,
    observationsSchema.parse,
    async () => {
      if (!(await reserveFlightRequest())) throw new Error('RATE_BUDGET');
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await publicFetch(
            'https://opensky-network.org/api/states/all?extended=1',
            {
              maxBytes: 25_000_000,
              headers: await headers(),
              signal: AbortSignal.timeout(config.MAP_HTTP_TIMEOUT_MS),
            },
          );
          if (response.status === 401) {
            authToken = undefined;
            if (!attempt) continue;
          }
          if (response.status === 429) {
            const seconds = Number(
              response.headers.get('X-Rate-Limit-Retry-After-Seconds') ?? 3600,
            );
            await databaseWrite(() =>
              db.dataSourceState.update({
                where: { id: 'opensky' },
                data: { nextRequestAt: new Date(Date.now() + Math.max(60, seconds) * 1000) },
              }),
            );
            throw new Error('RATE_BUDGET');
          }
          if (!response.ok) throw new Error(`HTTP_${response.status}`);
          const text = await response.text();
          if (Buffer.byteLength(text) > 20000000) throw new Error('RESPONSE_TOO_LARGE');
          return parseFlights(JSON.parse(text) as unknown);
        } catch (e) {
          if (attempt || (e instanceof Error && e.message === 'RATE_BUDGET')) throw e;
          await delay(250);
        }
      }
      throw new Error('FLIGHTS_UNAVAILABLE');
    },
  );
  if (result.data)
    replaceTraffic(
      'flights',
      result.data
        .filter((r) => r.expiresAt && +new Date(r.expiresAt) > Date.now())
        .map((r) => ({
          type: 'Feature',
          id: String(r.data.icao24 ?? r.externalId),
          geometry: r.geometry,
          properties: {
            id: String(r.data.icao24 ?? r.externalId),
            layer: 'flights',
            title: r.title,
            severity: r.severity,
            startedAt: new Date(r.startedAt).toISOString(),
            updatedAt: new Date(r.updatedAt).toISOString(),
            source: r.source,
            sourceUrl: r.sourceUrl,
            data: r.data,
          },
        })),
    );
  return result;
}
