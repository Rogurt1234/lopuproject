import type { Language } from '../../lib/localization.js';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { parse } from 'csv-parse/sync';
import sanitizeHtml from 'sanitize-html';
import { decodeHTML } from 'entities';
import { provider, sourceText } from '../maps/provider.js';
export const plain = (text: string) =>
  decodeHTML(sanitizeHtml(text, { allowedTags: [], allowedAttributes: {} }))
    .replace(/\s+/g, ' ')
    .trim();
const policyRate = z.object({
  id: z.string(),
  name: z.string(),
  ratePct: z.number(),
  from: z.string().nullable(),
});
export const bankData = z.object({
  rates: z.array(policyRate).min(1),
  nextMeeting: z.string().nullable(),
});
function rows(html: string) {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) =>
    [...match[1]!.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) => plain(cell[1]!)),
  );
}
export function parseBoeRate(html: string) {
  for (const cells of rows(html)) {
    const date = DateTime.fromFormat(cells[0] ?? '', 'dd MMM yy', { zone: 'UTC', locale: 'en' }),
      rate = Number(cells[1]);
    if (date.isValid && +date <= Date.now() && Number.isFinite(rate) && cells[1])
      return [{ id: 'bank-rate', name: 'Bank Rate', ratePct: rate, from: date.toISODate() }];
  }
  throw new Error('BOE_RATE_NOT_FOUND');
}
export function parseFedRates(html: string) {
  const sections = [...html.matchAll(/<h4[^>]*>\s*(\d{4})\s*<\/h4>/gi)];
  for (let i = 0; i < sections.length; i++) {
    const year = sections[i]![1]!,
      start = sections[i]!.index!,
      end = sections[i + 1]?.index ?? html.length;
    for (const cells of rows(html.slice(start, end))) {
      const date = new Date(`${cells[0]} ${year} 00:00:00 UTC`),
        value = cells
          .at(-1)
          ?.replace(/[–—]/g, '-')
          .trim()
          .match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
      if (Number.isFinite(+date) && +date <= Date.now() && value)
        return [
          {
            id: 'target-lower',
            name: 'Federal funds target lower bound',
            ratePct: Number(value[1]),
            from: date.toISOString().slice(0, 10),
          },
          {
            id: 'target-upper',
            name: 'Federal funds target upper bound',
            ratePct: Number(value[2]),
            from: date.toISOString().slice(0, 10),
          },
        ];
    }
  }
  throw new Error('FED_RATE_NOT_FOUND');
}
export function nextMeeting(html: string, bank: 'ecb' | 'fed' | 'boe', now = new Date()) {
  const dates: string[] = [];
  if (bank === 'ecb')
    for (const match of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) {
      const text = plain(match[2]!);
      if (!/monetary policy meeting/i.test(text) || /non-monetary|Day 1/i.test(text)) continue;
      const date = DateTime.fromFormat(plain(match[1]!), 'dd/MM/yyyy', { zone: 'UTC' });
      if (date.isValid) dates.push(date.toISODate()!);
    }
  if (bank === 'boe') {
    for (const match of html.matchAll(/Next due:\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})/gi)) {
      const date = DateTime.fromFormat(match[1]!, 'd LLLL yyyy', { zone: 'UTC', locale: 'en' });
      if (date.isValid) dates.push(date.toISODate()!);
    }
    for (const match of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const year = match[1]!.match(/monetary-policy-summary-and-minutes\/(\d{4})\//)?.[1],
        text = plain(match[1]!),
        dateText = text.match(/(\d{1,2})\s+([A-Za-z]+)/);
      if (year && dateText) {
        const date = DateTime.fromFormat(`${dateText[1]} ${dateText[2]} ${year}`, 'd LLLL yyyy', {
          zone: 'UTC',
          locale: 'en',
        });
        if (date.isValid) dates.push(date.toISODate()!);
      }
    }
  }
  if (bank === 'fed') {
    const headings = [...html.matchAll(/(\d{4}) FOMC Meetings/g)];
    for (let i = 0; i < headings.length; i++) {
      const part = html.slice(headings[i]!.index, headings[i + 1]?.index ?? html.length),
        year = headings[i]![1]!;
      for (const match of part.matchAll(
        /fomc-meeting__month[^>]*>([\s\S]*?)<\/div>\s*<div[^>]*fomc-meeting__date[^>]*>([\s\S]*?)<\/div>/gi,
      )) {
        const month = plain(match[1]!).split('/').at(-1)!,
          days = plain(match[2]!).match(/\d+/g);
        if (!days?.length) continue;
        const date = DateTime.fromFormat(`${days.at(-1)} ${month} ${year}`, 'd LLLL yyyy', {
          zone: 'UTC',
          locale: 'en',
        });
        if (date.isValid) dates.push(date.toISODate()!);
      }
    }
  }
  return dates.filter((date) => date >= now.toISOString().slice(0, 10)).sort()[0] ?? null;
}
const definitions = [
  {
    id: 'ecb' as const,
    name: 'European Central Bank',
    sourceUrl:
      'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html',
    meetingSourceUrl: 'https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html',
  },
  {
    id: 'fed' as const,
    name: 'Federal Reserve',
    sourceUrl: 'https://www.federalreserve.gov/monetarypolicy/openmarket.htm',
    meetingSourceUrl: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm',
  },
  {
    id: 'boe' as const,
    name: 'Bank of England',
    sourceUrl: 'https://www.bankofengland.co.uk/boeapps/database/Bank-Rate.asp',
    meetingSourceUrl: 'https://www.bankofengland.co.uk/monetary-policy/upcoming-mpc-dates',
  },
];
const bankLabels: Record<string, readonly [string, string, string]> = {
  ecb: ['Euroopa Keskpank', 'European Central Bank', 'Европейский центральный банк'],
  fed: ['USA Föderaalreserv', 'Federal Reserve', 'Федеральная резервная система США'],
  boe: ['Inglismaa Pank', 'Bank of England', 'Банк Англии'],
};
const rateLabels: Record<string, readonly [string, string, string]> = {
  policy: ['Baasintress', 'Policy rate', 'Policy rate'],
  deposit: ['Hoiustamise püsivõimalus', 'Deposit facility', 'Депозитная ставка'],
  refinancing: [
    'Põhilised refinantseerimisoperatsioonid',
    'Main refinancing operations',
    'Основная ставка рефинансирования',
  ],
  marginal: ['Laenamise püsivõimalus', 'Marginal lending facility', 'Предельная кредитная ставка'],
  'target-lower': [
    'Sihtvahemiku alampiir',
    'Federal funds target lower bound',
    'Нижняя граница целевого диапазона',
  ],
  'target-upper': [
    'Sihtvahemiku ülempiir',
    'Federal funds target upper bound',
    'Верхняя граница целевого диапазона',
  ],
  'bank-rate': ['Põhiintressimäär', 'Bank Rate', 'Ключевая ставка'],
};
export function localizedBankData(data: z.infer<typeof bankData>, language: Language) {
  const index = language === 'et' ? 0 : 1;
  return {
    ...data,
    rates: data.rates.map((rate) => ({ ...rate, name: rateLabels[rate.id]?.[index] ?? rate.name })),
  };
}
export async function centralBanks(language: Language = 'et') {
  await (await import('../flags/index.js')).assertFeatureRule('data.signals');
  const index = language === 'et' ? 0 : 1;
  const banks = await Promise.all(
    definitions.map(async (definition) => {
      const result = await provider(
        definition.id,
        `central-bank:${definition.id}`,
        6 * 3600_000,
        bankData.parse,
        async () => {
          const calendar = sourceText(definition.meetingSourceUrl).catch(() => null);
          let rates: z.infer<typeof policyRate>[];
          if (definition.id === 'ecb') {
            const responses = await Promise.all(
              [
                ['deposit', 'Deposit facility', 'DFR'],
                ['refinancing', 'Main refinancing operations', 'MRR_FR'],
                ['marginal', 'Marginal lending facility', 'MLFR'],
              ].map(async ([id, name, code]) => {
                const csv = await sourceText(
                    `https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.${code}.LEV?format=csvdata&lastNObservations=1`,
                  ),
                  rows = z.array(z.record(z.string(), z.string())).parse(
                    parse(csv, {
                      columns: true,
                      skip_empty_lines: true,
                      relax_column_count: true,
                    }),
                  ),
                  last = rows.at(-1);
                if (!last || !Number.isFinite(Number(last.OBS_VALUE)))
                  throw new Error('INVALID_ECB_RATE');
                return {
                  id: id!,
                  name: name!,
                  ratePct: Number(last.OBS_VALUE),
                  from: last.TIME_PERIOD ?? null,
                };
              }),
            );
            rates = responses;
          } else {
            const html = await sourceText(definition.sourceUrl);
            rates = definition.id === 'fed' ? parseFedRates(html) : parseBoeRate(html);
          }
          const html = await calendar;
          return { rates, nextMeeting: html ? nextMeeting(html, definition.id) : null };
        },
      );
      return {
        id: definition.id,
        name: bankLabels[definition.id]![index],
        rates: result.data ? localizedBankData(result.data, language).rates : [],
        nextMeeting: result.data?.nextMeeting ?? null,
        meetingSourceUrl: definition.meetingSourceUrl,
        source: definition.name,
        sourceUrl: definition.sourceUrl,
        available: result.available,
        updatedAt: result.updatedAt,
        stale: result.stale,
      };
    }),
  );
  return {
    banks,
    available: banks.some((bank) => bank.available),
    updatedAt: banks.map((bank) => bank.updatedAt).sort()[0]!,
    stale: banks.some((bank) => bank.stale),
  };
}
