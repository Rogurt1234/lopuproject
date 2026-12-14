import { z } from 'zod';
import type { Language } from '../../lib/localization.js';
import { db } from '../../db/client.js';
import { visibleArticleWhere } from '../admin/curation.js';
import { provider, sourceJson } from './provider.js';
import { geoOrigin } from './store.js';
import { locationSchema } from '../../api/article.js';
const nil = z.number().nullable(),
  response = <T extends z.ZodRawShape>(shape: T) =>
    z.object({ success: z.literal(true), data: z.array(z.object(shape)) });
const flowSchema = response({
  timestamp: z.number(),
  finland: nil,
  latvia: nil,
  estlink_1: nil,
  estlink_2: nil,
});
const capacitySchema = response({
  timestamp: z.number(),
  in_ntc: nil,
  out_ntc: nil,
  in_atc: nil,
  out_atc: nil,
});
const systemRow = z.object({
  timestamp: z.number(),
  production: nil,
  consumption: nil,
  system_balance: nil,
  production_renewable: nil.optional(),
  solar_energy_production: nil.optional(),
});
const systemSchema = z.object({
  success: z.literal(true),
  data: z.object({ real: z.array(systemRow) }),
});
const sourceUrl = 'https://dashboard.elering.ee/';
function recentQuery() {
  const to = new Date(),
    from = new Date(+to - 2 * 3600_000);
  return new URLSearchParams({ start: from.toISOString(), end: to.toISOString() });
}
export function flows() {
  return provider('elering', 'baltic:flows', 300_000, flowSchema.parse, () =>
    sourceJson('https://dashboard.elering.ee/api/transmission/cross-border/latest').then(
      flowSchema.parse,
    ),
  );
}
export async function interconnectors(language: Language = 'et') {
  await (await import('../flags/index.js')).assertFeatureRule('data.electricity');
  const query = recentQuery(),
    [flow, fi, lv] = await Promise.all([
      flows(),
      provider('elering', 'baltic:capacity:fi', 300_000, capacitySchema.parse, () =>
        sourceJson(
          `https://dashboard.elering.ee/api/transmission/cross-border-capacity/fi?${query}`,
        ).then(capacitySchema.parse),
      ),
      provider('elering', 'baltic:capacity:lv', 300_000, capacitySchema.parse, () =>
        sourceJson(
          `https://dashboard.elering.ee/api/transmission/cross-border-capacity/lv?${query}`,
        ).then(capacitySchema.parse),
      ),
    ]);
  const current = flow.data?.data.at(-1),
    fiCap = fi.data?.data.at(-1),
    lvCap = lv.data?.data.at(-1);
  const status = (
    capacity: typeof fiCap,
    measured: number | null | undefined,
    nominal: number | null,
  ): 'normal' | 'reduced' | 'outage' | null => {
    if (!capacity || capacity.in_ntc === null || capacity.out_ntc === null) return null;
    if (Math.max(capacity.in_ntc, capacity.out_ntc) === 0) return 'outage';
    if (nominal === null)
      return Math.min(capacity.in_ntc, capacity.out_ntc) === 0 ? 'reduced' : 'normal';
    if (
      Math.min(capacity.in_ntc, capacity.out_ntc) >= 1000 &&
      measured !== null &&
      measured !== undefined &&
      Math.abs(measured) > 0
    )
      return 'normal';
    return null;
  };
  const finlandStatusBasis =
    language === 'et'
      ? 'Eleringi mõõdetud kaablivoog ja Soome piiri netoülekandevõimsus. Piiri võimsus pole kaablite kaupa jaotatud.'
      : 'Elering measured cable flow and FI border NTC; no split of border capacity';
  const items = [
    {
      id: 'estlink-1' as const,
      name: 'Estlink 1',
      from: 'EE' as const,
      to: 'FI' as const,
      flowMw: current?.estlink_1 ?? null,
      nominalCapacityMw: 350,
      capacityExportMw: null,
      capacityImportMw: null,
      status: status(fiCap, current?.estlink_1, 350),
      statusBasis: finlandStatusBasis,
      observedAt: current ? new Date(current.timestamp * 1000).toISOString() : null,
      available: flow.available,
    },
    {
      id: 'estlink-2' as const,
      name: 'Estlink 2',
      from: 'EE' as const,
      to: 'FI' as const,
      flowMw: current?.estlink_2 ?? null,
      nominalCapacityMw: 650,
      capacityExportMw: null,
      capacityImportMw: null,
      status: status(fiCap, current?.estlink_2, 650),
      statusBasis: finlandStatusBasis,
      observedAt: current ? new Date(current.timestamp * 1000).toISOString() : null,
      available: flow.available,
    },
    {
      id: 'ee-lv' as const,
      name: 'Eesti–Läti / Estonia–Latvia',
      from: 'EE' as const,
      to: 'LV' as const,
      flowMw: current?.latvia ?? null,
      nominalCapacityMw: null,
      capacityExportMw: lvCap?.out_ntc ?? null,
      capacityImportMw: lvCap?.in_ntc ?? null,
      status: status(lvCap, current?.latvia, null),
      statusBasis:
        language === 'et'
          ? 'Eesti–Läti piiri netoülekandevõimsus suundade kaupa. Hooajalist nimivõimsust ei eeldata.'
          : 'Aggregate EE–LV directional NTC; no fixed seasonal nameplate assumed',
      observedAt: current ? new Date(current.timestamp * 1000).toISOString() : null,
      available: flow.available && lv.available,
    },
  ];
  return {
    interconnectors: items,
    source: 'Elering',
    sourceUrl,
    available: flow.available,
    updatedAt: [flow.updatedAt, fi.updatedAt, lv.updatedAt].sort()[0]!,
    stale: flow.stale || fi.stale || lv.stale,
  };
}
export async function grid() {
  await (await import('../flags/index.js')).assertFeatureRule('data.electricity');
  const query = recentQuery(),
    [system, flow] = await Promise.all([
      provider('elering', 'baltic:system', 300_000, systemSchema.parse, () =>
        sourceJson(`https://dashboard.elering.ee/api/system/with-plan?${query}`).then(
          systemSchema.parse,
        ),
      ),
      flows(),
    ]),
    row = system.data?.data.real.at(-1),
    current = flow.data?.data.at(-1),
    exchanges = [current?.finland, current?.latvia].filter(
      (value): value is number => typeof value === 'number',
    ),
    mix: { id: string; name_et: string; name_en: string; mw: number; derived: boolean }[] = [];
  if (row?.solar_energy_production !== null && row?.solar_energy_production !== undefined)
    mix.push({
      id: 'solar',
      name_et: 'Päike',
      name_en: 'Solar',
      mw: row.solar_energy_production,
      derived: false,
    });
  if (row?.production_renewable !== null && row?.production_renewable !== undefined) {
    mix.push({
      id: 'other-renewables',
      name_et: 'Muu taastuvenergia',
      name_en: 'Other renewables',
      mw: Math.max(0, row.production_renewable - (row.solar_energy_production ?? 0)),
      derived: true,
    });
    if (row.production !== null)
      mix.push({
        id: 'non-renewable-other',
        name_et: 'Mittetaastuv ja muu tootmine',
        name_en: 'Non-renewable and other generation',
        mw: Math.max(0, row.production - row.production_renewable),
        derived: true,
      });
  }
  return {
    country: 'EE' as const,
    observedAt: row ? new Date(row.timestamp * 1000).toISOString() : null,
    productionMw: row?.production ?? null,
    consumptionMw: row?.consumption ?? null,
    systemBalanceMw: row?.system_balance ?? null,
    importMw: exchanges.length
      ? exchanges.reduce((sum, value) => sum + Math.max(0, -value), 0)
      : null,
    exportMw: exchanges.length
      ? exchanges.reduce((sum, value) => sum + Math.max(0, value), 0)
      : null,
    mix,
    source: 'Elering',
    sourceUrl,
    available: system.available,
    updatedAt: system.updatedAt,
    stale: system.stale || flow.stale,
  };
}
export const historicalIncidents = [
  {
    id: 'balticconnector-2023',
    title: 'Balticconnector damage reported on 8 October 2023',
    assetIds: ['balticconnector'],
    startedAt: '2023-10-08T00:00:00Z',
    endedAt: '2024-04-22T00:00:00Z',
    severity: 90,
    status: 'historical' as const,
    source: 'Gasgrid Finland',
    sourceUrl:
      'https://gasgrid.fi/en/bulletins/balticconnector-in-commercial-use-from-monday-22-april-onwards/',
    articleIds: [] as string[],
    location: { name: 'Gulf of Finland', lat: 59.8, lon: 24.2 },
  },
  {
    id: 'estlink-2-2024-jan',
    title: 'Estlink 2 cable fault, January–September 2024',
    assetIds: ['estlink-2'],
    startedAt: '2024-01-26T00:00:00Z',
    endedAt: '2024-09-03T00:00:00Z',
    severity: 90,
    status: 'historical' as const,
    source: 'Elering',
    sourceUrl: 'https://www.elering.ee/en/estlink-2',
    articleIds: [] as string[],
    location: { name: 'Gulf of Finland', lat: 59.8, lon: 26.5 },
  },
  {
    id: 'estlink-2-2024-dec',
    title: 'Estlink 2 interruption reported on 25 December 2024',
    assetIds: ['estlink-2'],
    startedAt: '2024-12-25T10:26:00Z',
    endedAt: null,
    severity: 90,
    status: 'historical' as const,
    source: 'Elering',
    sourceUrl: 'https://www.elering.ee/en/estlink-2',
    articleIds: [] as string[],
    location: { name: 'Gulf of Finland', lat: 59.8, lon: 26.5 },
  },
];
export function incidentAssets(text: string) {
  if (
    !/damage|damaged|disrupt|outage|fault|broken|incident|kahjust|rik[ek]|rikk|katke|purun|vahejuhtum/i.test(
      text,
    )
  )
    return [];
  return [
    ['estlink-1', /est\s*link\s*[-–]?\s*1\b/i],
    ['estlink-2', /est\s*link\s*[-–]?\s*2\b/i],
    ['balticconnector', /baltic\s*connector/i],
    ['elisa-ee-fi', /elisa.{0,50}(?:cable|kaabel)|(?:cable|kaabel).{0,50}elisa/i],
  ]
    .filter(([, regex]) => (regex as RegExp).test(text))
    .map(([id]) => String(id));
}
export async function incidents() {
  const historical = (await db.balticIncident.findMany()).map((row) => ({
    id: row.id,
    title: row.title,
    assetIds: z.array(z.string()).parse(row.assetIds),
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    severity: row.severity,
    status: 'historical' as const,
    source: row.source,
    sourceUrl: row.sourceUrl,
    articleIds: [] as string[],
    location: row.location ? locationSchema.parse(row.location) : null,
  }));
  const rows = await db.article.findMany({
    where: {
      ...visibleArticleWhere(),
      publishedAt: { gte: new Date(Date.now() - 30 * 86400_000) },
      ...(!geoOrigin().origin ? {} : { origin: 'real' }),
    },
    orderBy: { publishedAt: 'desc' },
    take: 2000,
  });
  const reported = rows.flatMap((article) => {
    const assets = incidentAssets(article.title + ' ' + article.summary);
    if (!assets.length) return [];
    return [
      {
        id: `news:${article.id}`,
        title: article.title,
        assetIds: assets,
        startedAt: article.publishedAt.toISOString(),
        endedAt: null,
        severity: 60,
        status: 'reported' as const,
        source: article.sourceId,
        sourceUrl: article.url,
        articleIds: [article.id],
        location: article.location ? locationSchema.parse(article.location) : null,
      },
    ];
  });
  return {
    incidents: [...reported, ...historical].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    available: true,
    updatedAt: new Date().toISOString(),
    stale: false,
  };
}
