import { createHmac } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { publicFetch } from '../lib/public-url.js';
import { recordUpstream } from './monitoring.js';
import { singleFlight } from './cache.js';
import { distanceMeters } from './address-lookup.js';

const endpoint = 'https://inaadress.maaamet.ee/inaadress/gazetteer';
const id = 'in-ads';
export const addressAttribution = {
  name: 'Maa- ja Ruumiamet, In-ADS',
  licenseUrl: 'https://geoportaal.maaruum.ee/docs/aadress/In-ADS_terms_of_use.pdf',
};
const placeKinds = new Set(['1', '2', '3', 'EHAK', 'ASUSTUSYKSUS', 'VAIKEKOHT']);
const rowSchema = z.object({
  ads_oid: z.string().optional(),
  adr_id: z.string().optional(),
  ipikkaadress: z.string().max(600).optional(),
  pikkaadress: z.string().max(600).optional(),
  omavalitsus: z.string().max(150).optional(),
  liik: z.string().optional(),
  liikVal: z.string().optional(),
  viitepunkt_b: z.coerce.number().min(57).max(61),
  viitepunkt_l: z.coerce.number().min(21).max(30),
});
const upstreamSchema = z.object({ addresses: z.array(z.unknown()).max(100).default([]) });
type Hit = { id: string; label: string; lat: number; lon: number; municipality: string | null };
type Result = { addresses: Hit[]; places: Hit[] };
type Entry = { data: Result; at: number };
const memo = new Map<string, Entry>();
const minute = 60000;

const radians = (value: number) => (value * Math.PI) / 180;
const inverseFlattening = 298.257222101;
const flattening = 1 / inverseFlattening;
const eccentricity = Math.sqrt(flattening * (2 - flattening));
const majorAxis = 6378137;
const m = (phi: number) => Math.cos(phi) / Math.sqrt(1 - (eccentricity * Math.sin(phi)) ** 2);
const t = (phi: number) => {
  const term = eccentricity * Math.sin(phi);
  return Math.tan(Math.PI / 4 - phi / 2) / ((1 - term) / (1 + term)) ** (eccentricity / 2);
};
const firstParallel = radians(59 + 20 / 60);
const secondParallel = radians(58);
const n =
  Math.log(m(firstParallel) / m(secondParallel)) / Math.log(t(firstParallel) / t(secondParallel));
const factor = (majorAxis * m(firstParallel)) / (n * t(firstParallel) ** n);
const origin = factor * t(radians(57.5175539305556)) ** n;

export function estoniaGrid(lat: number, lon: number) {
  const radial = factor * t(radians(lat)) ** n;
  const theta = n * radians(lon - 24);
  return {
    x: Math.round(500000 + radial * Math.sin(theta)),
    y: Math.round(6375000 + origin - radial * Math.cos(theta)),
  };
}

async function reserve() {
  await db.dataSourceState.upsert({
    where: { id },
    create: {
      id,
      name: addressAttribution.name,
      attribution: addressAttribution.name,
      licenseUrl: addressAttribution.licenseUrl,
    },
    update: {},
  });
  const now = new Date();
  const allowed = await db.dataSourceState.updateMany({
    where: { id, OR: [{ nextRequestAt: null }, { nextRequestAt: { lte: now } }] },
    data: {
      lastAttemptAt: now,
      nextRequestAt: new Date(+now + 1200),
      requestCount: { increment: 2 },
    },
  });
  if (!allowed.count) throw new AppError(429, 'RATE_LIMITED', 'Address lookup is busy.');
}

async function requestAddresses(query: Record<string, string>) {
  await reserve();
  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    results: '10',
    ihist: '0',
    appartment: '0',
    ...query,
  }).toString();
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await publicFetch(url.href, {
      maxBytes: 512000,
      timeoutMs: 3500,
      headers: { Accept: 'application/json', 'User-Agent': 'Hommik/1.0' },
    }).catch(() => null);
    if (response?.ok) {
      const { addresses } = upstreamSchema.parse(await response.json());
      const result: Result = { addresses: [], places: [] };
      for (const raw of addresses) {
        const parsed = rowSchema.safeParse(raw);
        if (!parsed.success) continue;
        const row = parsed.data;
        const label = row.ipikkaadress ?? row.pikkaadress;
        const identity = row.adr_id ?? row.ads_oid;
        if (!label || !identity) continue;
        const hits =
          placeKinds.has(row.liikVal ?? '') || placeKinds.has(row.liik ?? '')
            ? result.places
            : result.addresses;
        const hit = {
          id: identity,
          label: label.trim(),
          lat: row.viitepunkt_b,
          lon: row.viitepunkt_l,
          municipality: row.omavalitsus || null,
        };
        if (!hits.some((item) => item.id === hit.id && item.label === hit.label)) hits.push(hit);
      }
      await db.dataSourceState.update({
        where: { id },
        data: { available: true, lastError: null, lastSuccessAt: new Date() },
      });
      await recordUpstream('in-ads', true).catch(() => undefined);
      return result;
    }
    await response?.body?.cancel();
    if (attempt || (response && response.status < 500)) break;
    await delay(600);
  }
  throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Address lookup is temporarily unavailable.');
}

async function geocode(query: Record<string, string>) {
  const key = createHmac('sha256', config.SESSION_SECRET)
    .update(JSON.stringify(query))
    .digest('hex');
  const old = memo.get(key);
  if (old && Date.now() - old.at < 5 * minute) return { ...old, available: true, stale: false };
  return singleFlight('in-ads:' + key, async () => {
    try {
      const result = { data: await requestAddresses(query), at: Date.now() };
      if (memo.size >= 300) memo.delete(memo.keys().next().value!);
      memo.set(key, result);
      return { ...result, available: true, stale: false };
    } catch (error) {
      if (!(error instanceof AppError && error.status === 429)) {
        await db.dataSourceState
          .updateMany({
            where: { id },
            data: { available: false, lastError: 'UPSTREAM_UNAVAILABLE' },
          })
          .catch(() => undefined);
        await recordUpstream('in-ads', false).catch(() => undefined);
      }
      if (old && Date.now() - old.at < 15 * minute) return { ...old, available: true, stale: true };
      return {
        data: { addresses: [], places: [] },
        at: Date.now(),
        available: false,
        stale: false,
      };
    }
  });
}

export const searchAddresses = (q: string) => geocode({ address: q.normalize('NFC').trim() });

export async function reverseAddress(lat: number, lon: number) {
  const empty = {
    address: null,
    available: true,
    attribution: addressAttribution,
    updatedAt: new Date().toISOString(),
    stale: false,
  };
  if (lat < 57 || lat > 61 || lon < 21 || lon > 30) return empty;
  const point = estoniaGrid(lat, lon);
  const result = await geocode({ x: String(point.x), y: String(point.y) });
  const address =
    [...result.data.addresses].sort(
      (a, b) => distanceMeters(a, { lat, lon }) - distanceMeters(b, { lat, lon }),
    )[0] ?? null;
  return {
    address,
    available: result.available,
    attribution: addressAttribution,
    updatedAt: new Date(result.at).toISOString(),
    stale: result.stale,
  };
}
