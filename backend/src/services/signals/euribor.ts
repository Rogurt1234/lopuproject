import { XMLParser } from 'fast-xml-parser';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { provider, sourceText } from '../maps/provider.js';
import { sourceConfigured } from '../maps/sources.js';
import { assertUserFeature } from '../flags/index.js';
import { euriborSchema } from '../../api/data-finalisation-types.js';
import { loanSettingsSchema } from '../../api/finalisation-types.js';
import { calendarNow } from '../../lib/time.js';
const sourceUrl =
  'https://www.suomenpankki.fi/en/statistics/interest-rates-and-exchange-rates/euribor-rates/';
const reportUrl = (report: string) =>
  'https://reports.suomenpankki.fi/WebForms/ReportViewerPage.aspx?output=xml&report=' +
  encodeURIComponent('/tilastot/markkina-_ja_hallinnolliset_korot/' + report);
const tenor = z.union([z.literal(3), z.literal(6), z.literal(12)]);
const observationSchema = z
  .object({ date: z.iso.date(), tenorMonths: tenor, ratePct: z.number().min(-10).max(50) })
  .strict();
type Observation = z.infer<typeof observationSchema>;
const observations = z.array(observationSchema);
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
export function parseEuriborXml(text: string): Observation[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('Unsupported Euribor XML declaration');
  const parsed: unknown = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    parseAttributeValue: false,
    processEntities: false,
  }).parse(text);
  const report = object(parsed) && object(parsed.Report) ? parsed.Report : null;
  const data = report && object(report.data) ? report.data : null;
  const collection = data && object(data.period_Collection) ? data.period_Collection : null;
  const periods = collection ? collection.period : null;
  const rows: Observation[] = [];
  for (const period of Array.isArray(periods) ? periods : [periods]) {
    if (!object(period) || typeof period['@_value'] !== 'string') continue;
    const date = z.iso.date().safeParse(period['@_value']);
    if (!date.success) continue;
    const group = period.col_grp_currency_Collection ?? period.matrix1_Title_Collection;
    if (!object(group)) continue;
    for (const row of Array.isArray(group.rate) ? group.rate : [group.rate]) {
      if (!object(row) || typeof row['@_name'] !== 'string' || !object(row.intr)) continue;
      const maturity = /^(3|6|12)\s+months?(?:\s+\(act\/360\))?$/i.exec(row['@_name'].trim());
      const raw = row.intr['@_value'];
      if (!maturity || typeof raw !== 'string' || !/^[-+]?\d+(?:[.,]\d+)?$/.test(raw.trim()))
        continue;
      const parsed = observationSchema.safeParse({
        date: date.data,
        tenorMonths: Number(maturity[1]),
        ratePct: Number(raw.replace(',', '.')),
      });
      if (parsed.success) rows.push(parsed.data);
    }
  }
  if (!rows.length) throw new Error('No valid Euribor observations');
  return [...new Map(rows.map((row) => [row.tenorMonths + ':' + row.date, row])).values()].sort(
    (a, b) => a.date.localeCompare(b.date) || a.tenorMonths - b.tenorMonths,
  );
}
export function annuityPayment(balance: number, months: number, ratePct: number) {
  if (![balance, months, ratePct].every(Number.isFinite) || balance <= 0 || months < 1) return null;
  const rate = ratePct / 1200;
  if (rate <= -1) return null;
  const payment =
    Math.abs(rate) < 1e-10
      ? balance / months
      : (balance * rate) / -Math.expm1(-months * Math.log1p(rate));
  return Number.isFinite(payment) ? Math.round(payment * 100) / 100 : null;
}
export function referenceChange(
  rows: { date: string; ratePct: number }[],
  date: string,
  months: number,
) {
  const target = DateTime.fromISO(date).minus({ months }),
    candidate = rows.filter((row) => row.date <= target.toISODate()!).at(-1);
  const latest = rows.find((row) => row.date === date);
  if (!candidate || !latest || +target - +DateTime.fromISO(candidate.date) > 7 * 86400000)
    return null;
  return latest.ratePct - candidate.ratePct;
}
export async function euribor(userId?: string) {
  await assertUserFeature('data.signals', userId);
  const now = calendarNow().setZone('Europe/Tallinn'),
    today = now.toISODate()!;
  let result: { data: Observation[] | null; available: boolean; updatedAt: string; stale: boolean };
  result = await provider(
    'euribor',
    'euribor:daily:v38',
    21600000,
    observations.parse,
    async () => {
      const texts = await Promise.all([
        sourceText(reportUrl('euribor_korot_xml_long_en')),
        sourceText(reportUrl('euribor_korot_today_xml_en')),
      ]);
      const rows = texts.flatMap(parseEuriborXml),
        from = now.minus({ years: 1, days: 8 }).toISODate()!;
      return [
        ...new Map(
          rows
            .filter((row) => row.date >= from && row.date <= today)
            .map((row) => [row.tenorMonths + ':' + row.date, row]),
        ).values(),
      ].sort((a, b) => a.date.localeCompare(b.date));
    },
  );
  const reason = !sourceConfigured('euribor')
    ? 'LICENSE_REQUIRED'
    : result.data
      ? null
      : 'UPSTREAM_UNAVAILABLE';
  const rates = ([3, 6, 12] as const).map((tenorMonths) => {
    const rows = (result.data ?? [])
      .filter((row) => row.tenorMonths === tenorMonths && row.date <= today)
      .sort((a, b) => a.date.localeCompare(b.date));
    const latest = rows.at(-1),
      old = latest
        ? +now.startOf('day') - +DateTime.fromISO(latest.date, { zone: 'Europe/Tallinn' }) >
          7 * 86400000
        : false;
    const available = Boolean(latest && !old),
      from = latest ? DateTime.fromISO(latest.date).minus({ years: 1 }).toISODate()! : today;
    return {
      tenorMonths,
      date: latest?.date ?? null,
      ratePct: available ? latest!.ratePct : null,
      change1mPp: available ? referenceChange(rows, latest!.date, 1) : null,
      change1yPp: available ? referenceChange(rows, latest!.date, 12) : null,
      history: rows
        .filter((row) => row.date >= from)
        .map(({ date, ratePct }) => ({ date, ratePct })),
      available,
      reason: reason ?? (old ? 'STALE_REFERENCE' : available ? null : 'TENOR_UNAVAILABLE'),
      updatedAt: result.updatedAt,
      stale: result.stale || old,
    };
  });
  const saved = userId ? await db.loanSettings.findUnique({ where: { userId } }) : null;
  const settings = saved ? loanSettingsSchema.parse(saved.value) : null;
  let loan: z.infer<typeof euriborSchema>['loan'] = null;
  if (settings?.enabled) {
    const latest = rates.find((rate) => rate.tenorMonths === settings.tenorMonths)?.ratePct ?? null;
    const paymentNow =
      settings.previousRatePct === null
        ? null
        : annuityPayment(
            settings.balanceEur,
            settings.remainingMonths,
            settings.previousRatePct + settings.marginPct,
          );
    const paymentNext =
      latest === null
        ? null
        : annuityPayment(
            settings.balanceEur,
            settings.remainingMonths,
            latest + settings.marginPct,
          );
    const difference =
      paymentNow === null || paymentNext === null
        ? null
        : Math.round((paymentNext - paymentNow) * 100) / 100;
    const { enabled: _, ...publicSettings } = settings;
    loan = {
      ...publicSettings,
      latestRatePct: latest,
      paymentNowEur: paymentNow,
      paymentAtResetEstimateEur: paymentNext,
      monthlyChangeEur: difference,
      estimateNotFutureFixing: true,
      assumptions: [
        'equal-monthly-annuity',
        'no-interest-floor-assumed',
        'fees-and-insurance-excluded',
        'latest-known-fixing-held-at-reset',
      ],
      text:
        difference === null
          ? {
              et: 'Maksete võrdluseks on vaja laenujääki ja praeguse makse Euribori.',
              en: 'A payment comparison needs the loan balance and the fixing used for your current payment.',
            }
          : {
              et: `Viimase teadaoleva Euribori korral oleks kuumakse hinnanguliselt ${Math.abs(difference).toFixed(2).replace('.', ',')} € ${difference >= 0 ? 'suurem' : 'väiksem'}.`,
              en: `Using the latest known Euribor, the estimated monthly payment would be €${Math.abs(difference).toFixed(2)} ${difference >= 0 ? 'higher' : 'lower'}.`,
            },
    };
  }
  return euriborSchema.parse({
    source: 'Bank of Finland / EMMI',
    sourceUrl,
    attribution:
      'Bank of Finland / European Money Markets Institute; Euribor® is an EMMI registered trademark; 24-hour delayed data; commercial redistribution requires EMMI permission',
    delayHours: 24,
    rates,
    loan,
    available: rates.some((row) => row.available),
    reason: reason ?? (rates.some((row) => row.available) ? null : 'REFERENCE_UNAVAILABLE'),
    updatedAt: result.updatedAt,
    stale: rates.some((row) => row.stale),
  });
}
