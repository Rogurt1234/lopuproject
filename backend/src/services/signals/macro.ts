import { provider, sourceJson } from '../maps/provider.js';
import { jsonStatSchema, jsonStatRows } from './json-stat.js';
const datasets = [
  {
    id: 'inflation' as const,
    name_et: 'Inflatsioon',
    name_en: 'Inflation',
    frequency: 'month' as const,
    dataset: 'prc_hicp_minr',
    query: { unit: 'RCH_A', coicop18: 'TOTAL' },
    periods: 26,
  },
  {
    id: 'unemployment' as const,
    name_et: 'Töötus',
    name_en: 'Unemployment',
    frequency: 'month' as const,
    dataset: 'UNE_RT_M',
    query: { unit: 'PC_ACT', sex: 'T', age: 'TOTAL', s_adj: 'SA' },
    periods: 26,
  },
  {
    id: 'gdp-growth' as const,
    name_et: 'SKP kasv',
    name_en: 'GDP growth',
    frequency: 'quarter' as const,
    dataset: 'NAMQ_10_GDP',
    query: { unit: 'CLV_PCH_PRE', na_item: 'B1GQ', s_adj: 'SCA' },
    periods: 10,
  },
];
export function alignMacroSeries(value: unknown, limit = 24) {
  const data = jsonStatSchema.parse(value);
  if (
    !data.id.some((id) => id.toLowerCase() === 'geo') ||
    data.id.some(
      (id, index) => !['geo', 'time'].includes(id.toLowerCase()) && data.size[index] !== 1,
    )
  )
    throw new Error('MACRO_QUERY_NOT_PAIRED_SERIES');
  const rows = new Map<string, { period: string; ee: number | null; eu: number | null }>();
  for (const row of jsonStatRows(data)) {
    const geo = row.dimensions.geo ?? row.dimensions.GEO,
      period = row.dimensions.time ?? row.dimensions.TIME;
    if (!period || !['EE', 'EU27_2020'].includes(geo ?? '')) continue;
    const pair = rows.get(period) ?? { period, ee: null, eu: null };
    if (geo === 'EE') pair.ee = row.value;
    else pair.eu = row.value;
    rows.set(period, pair);
  }
  const sorted = [...rows.values()].sort((a, b) => a.period.localeCompare(b.period));
  const common = [...sorted].reverse().find((row) => row.ee !== null && row.eu !== null);
  const history = sorted.filter((row) => !common || row.period <= common.period).slice(-limit);
  return {
    latest: common
      ? {
          period: common.period,
          ee: common.ee!,
          eu: common.eu!,
          differencePp: common.ee! - common.eu!,
        }
      : null,
    history,
  };
}
export async function macro(region: 'ee' | 'eu') {
  await (await import('../flags/index.js')).assertFeatureRule('data.signals');
  const geo = region === 'ee' ? ('EE' as const) : ('EU27_2020' as const);
  const indicators = await Promise.all(
    datasets.map(async (definition) => {
      const params = new URLSearchParams({
        format: 'JSON',
        lang: 'EN',
        lastTimePeriod: String(definition.periods),
      });
      params.append('geo', 'EE');
      params.append('geo', 'EU27_2020');
      for (const [key, value] of Object.entries(definition.query))
        if (value !== undefined) params.set(key, value);
      const sourceUrl = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${definition.dataset}?${params}`,
        parseSeries = (value: unknown) => {
          const data = jsonStatSchema.parse(value);
          alignMacroSeries(data, definition.frequency === 'quarter' ? 8 : 24);
          return data;
        },
        result = await provider(
          'eurostat',
          `macro:aligned:${definition.id}:v38`,
          6 * 3600_000,
          parseSeries,
          () => sourceJson(sourceUrl).then(parseSeries),
        );
      const aligned = result.data
        ? alignMacroSeries(result.data, definition.frequency === 'quarter' ? 8 : 24)
        : { latest: null, history: [] };
      return {
        id: definition.id,
        name_et: definition.name_et,
        name_en: definition.name_en,
        unit: '%',
        frequency: definition.frequency,
        ...aligned,
        values: aligned.history.map((row) => ({
          period: row.period,
          value: region === 'ee' ? row.ee : row.eu,
        })),
        available: result.available && aligned.latest !== null,
        updatedAt: result.updatedAt,
        stale: result.stale,
      };
    }),
  );
  return {
    region,
    geo,
    indicators,
    source: 'Eurostat' as const,
    sourceUrl: 'https://ec.europa.eu/eurostat/',
    available: indicators.some((item) => item.available),
    updatedAt: indicators.map((item) => item.updatedAt).sort()[0]!,
    stale: indicators.some((item) => item.stale),
  };
}
