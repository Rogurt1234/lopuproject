import { XMLParser } from 'fast-xml-parser';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { provider, sourceText } from './provider.js';
import { observationsSchema } from './hazards.js';
import { capSeverity, validDate, publicUrl } from './geo.js';
import type { Observation } from './store.js';
import { parseWarnings } from '../weather-extras.js';
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
});
export function parseCapFeed(xml: string, country?: string): Observation[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('UNSAFE_WARNING_XML');
  const root = z
      .object({ feed: z.object({ entry: z.unknown().optional() }) })
      .parse(parser.parse(xml)),
    entries = Array.isArray(root.feed.entry)
      ? root.feed.entry
      : root.feed.entry
        ? [root.feed.entry]
        : [];
  return entries.flatMap((raw) => {
    const parsed = z
      .object({
        id: z.string(),
        title: z.string(),
        updated: z.string(),
        onset: z.string().optional(),
        sent: z.string().optional(),
        expires: z.string(),
        severity: z.string().optional(),
        polygon: z.union([z.string(), z.array(z.string())]).optional(),
        areaDesc: z.string().optional(),
        status: z.string().optional(),
        event: z.string().optional(),
      })
      .safeParse(raw);
    if (!parsed.success || (parsed.data.status && parsed.data.status !== 'Actual')) return [];
    const e = parsed.data,
      polygons = (Array.isArray(e.polygon) ? e.polygon : e.polygon ? [e.polygon] : []).flatMap(
        (text) => {
          const ring = text
            .trim()
            .split(/\s+/)
            .map((p) => {
              const [lat, lon] = p.split(',').map(Number);
              return [lon!, lat!] as [number, number];
            });
          if (
            ring.length < 4 ||
            ring.some(
              (p) =>
                !Number.isFinite(p[0]) ||
                !Number.isFinite(p[1]) ||
                Math.abs(p[0]) > 180 ||
                Math.abs(p[1]) > 90,
            )
          )
            return [];
          if (ring[0]![0] !== ring.at(-1)![0] || ring[0]![1] !== ring.at(-1)![1])
            ring.push(ring[0]!);
          return [ring];
        },
      );
    if (!polygons.length) return [];
    return [
      {
        externalId: e.id,
        title: e.title,
        geometry: { type: 'MultiPolygon' as const, coordinates: polygons.map((ring) => [ring]) },
        severity: capSeverity(e.severity ?? ''),
        startedAt: validDate(e.sent ?? e.updated),
        endedAt: validDate(e.expires),
        updatedAt: validDate(e.updated),
        expiresAt: validDate(e.expires),
        source: 'meteoalarm',
        sourceUrl: publicUrl(e.id, 'https://meteoalarm.org/'),
        countries: country ? [country] : undefined,
        data: {
          onset: e.onset ?? null,
          area: e.areaDesc ?? null,
          officialSeverity: e.severity ?? null,
          event: e.event ?? null,
          attribution: 'Meteoalarm / EUMETNET and originating national meteorological service',
        },
      },
    ];
  });
}
const countryCodes: Record<string, string> = {
  estonia: 'EE',
  finland: 'FI',
  latvia: 'LV',
  lithuania: 'LT',
  sweden: 'SE',
  norway: 'NO',
  denmark: 'DK',
  germany: 'DE',
  poland: 'PL',
  france: 'FR',
  italy: 'IT',
  spain: 'ES',
  portugal: 'PT',
  netherlands: 'NL',
  belgium: 'BE',
  luxembourg: 'LU',
  ireland: 'IE',
  unitedkingdom: 'GB',
  austria: 'AT',
  switzerland: 'CH',
  czechia: 'CZ',
  slovakia: 'SK',
  hungary: 'HU',
  slovenia: 'SI',
  croatia: 'HR',
  romania: 'RO',
  bulgaria: 'BG',
  greece: 'GR',
  cyprus: 'CY',
  malta: 'MT',
  serbia: 'RS',
  montenegro: 'ME',
  northmacedonia: 'MK',
  bosniaandherzegovina: 'BA',
  moldova: 'MD',
  ukraine: 'UA',
  israel: 'IL',
  iceland: 'IS',
};
export async function europeanWarnings() {
  return provider(
    'meteoalarm',
    'layer:weather-europe',
    600_000,
    observationsSchema.parse,
    async () => {
      const listing = await sourceText('https://feeds.meteoalarm.org/');
      const urls = [
        ...new Set(
          [
            ...listing.matchAll(
              /(?:https:\/\/feeds\.meteoalarm\.org)?\/feeds\/meteoalarm-legacy-atom-([a-z-]+)/g,
            ),
          ].map((match) => new URL(match[0], 'https://feeds.meteoalarm.org').href),
        ),
      ];
      if (!urls.length) throw new Error('INVALID_METEOALARM_CATALOG');
      const observations: Observation[] = [];
      let successes = 0;
      for (let i = 0; i < urls.length; i += 6) {
        const responses = await Promise.allSettled(
          urls.slice(i, i + 6).map(async (url) => {
            const name = url.split('-atom-')[1]!.replaceAll('-', '');
            return parseCapFeed(await sourceText(url), countryCodes[name]);
          }),
        );
        for (const result of responses)
          if (result.status === 'fulfilled') {
            successes++;
            observations.push(...result.value);
          }
      }
      if (!successes) throw new Error('METEOALARM_UNAVAILABLE');
      return observations;
    },
  );
}
export function parseEstonianWarnings(xml: string): Record<string, unknown>[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('UNSAFE_WARNING_XML');
  const parsed = parser.parse(xml) as unknown;
  const root = z
    .object({ warnings: z.union([z.string(), z.object({ warning: z.unknown().optional() })]) })
    .parse(parsed).warnings;
  if (typeof root === 'string') return [];
  return (Array.isArray(root.warning) ? root.warning : root.warning ? [root.warning] : []).map(
    (item) => z.record(z.string(), z.unknown()).parse(item),
  );
}
export async function estonianWarnings() {
  return provider('weather-ee', 'layer:weather-ee', 600_000, observationsSchema.parse, async () => {
    const xml = await sourceText('https://www.ilmateenistus.ee/ilma_andmed/xml/hoiatus.php'),
      warnings = parseWarnings(xml, 'et'),
      issued = parseEstonianWarnings(xml)
        .map((row) => Number(row.timestamp))
        .filter(Number.isFinite),
      cities = await db.city.findMany();
    return warnings.flatMap((warning) => {
      const text = JSON.stringify(warning),
        name = warning.title,
        city = cities.find((item) => text.toLowerCase().includes(item.name.toLowerCase())),
        start = warning.from,
        end = warning.to;
      if (!start || !end) return [];
      const startedAt = issued.length ? new Date(Math.max(...issued) * 1000) : validDate(start),
        endedAt = validDate(end);
      return [
        {
          externalId: `ee:${warning.id}:${startedAt.toISOString()}`,
          title: name,
          geometry: {
            type: 'Point' as const,
            coordinates: city
              ? ([city.lon, city.lat] as [number, number])
              : ([25.5, 58.6] as [number, number]),
          },
          severity: 25,
          startedAt,
          endedAt,
          updatedAt: new Date(),
          expiresAt: endedAt,
          source: 'weather-ee',
          sourceUrl: 'https://www.ilmateenistus.ee/ilm/ilmavaatlused/hoiatused/',
          countries: ['EE'],
          data: {
            onset: start,
            officialWarning: warning,
            severityBasis: 'Application display score; official source supplies no severity tier',
            geometryAccuracy: city ? 'area-town-center' : 'country-marker',
          },
        },
      ];
    });
  });
}
