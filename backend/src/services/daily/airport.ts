import { load } from 'cheerio';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { airportFlightSchema } from '../../api/daily-types.js';
import { provider, sourceJson } from '../maps/provider.js';
import { dailyMeta } from './meta.js';
const directionSchema = z.enum(['departures', 'arrivals']);
const boardSchema = z.object({
  dates: z.array(z.string()),
  flights: z.array(airportFlightSchema.extend({ date: z.string(), direction: directionSchema })),
});
const boardUrl = 'https://airport.ee/wp-json/airport/v1/flights?id=18&type=&filter=&lang=en';
export function parseAirport(value: unknown) {
  const html = z.object({ html: z.string().max(2_000_000) }).parse(value).html,
    $ = load(html),
    dates = new Set<string>(),
    flights: z.infer<typeof boardSchema>['flights'] = [];
  if (!$('ul.js-flights-container').length) throw new Error('Missing airport board');
  $('ul.js-flights-container').each((_index, ul) => {
    const direction = directionSchema.safeParse($(ul).attr('data-type'));
    if (!direction.success) return;
    let date: string | null = null;
    $(ul)
      .children('li')
      .each((_i, li) => {
        const item = $(li),
          card = item.find('article.card-flight');
        if (!card.length) {
          const text = item.text().trim().replace(/\s+/g, ' ');
          for (const locale of ['et', 'en']) {
            const d = DateTime.fromFormat(text, 'd. LLLL yyyy', { locale, zone: 'Europe/Tallinn' });
            if (d.isValid) {
              date = d.toISODate();
              dates.add(date!);
              break;
            }
          }
          return;
        }
        if (!date) return;
        const link = card.find('a.card-flight__link').attr('href'),
          id = link ? new URL(link, 'https://airport.ee').searchParams.get('id') : null;
        const old = card.find('del.card-flight__time').text().trim(),
          clock = old || card.find('time').attr('datetime'),
          number = card.find('.card-flight__flight-numbers').text().trim().replace(/\s+/g, ' '),
          destination = card.find('.card-flight__title').text().trim(),
          status = card.find('.card-flight__tag').text().trim() || null;
        if (!id || !clock || !/^\d{2}:\d{2}$/.test(clock) || !number || !destination) return;
        const scheduled = DateTime.fromISO(`${date}T${clock}`, { zone: 'Europe/Tallinn' });
        if (!scheduled.isValid) return;
        const updated = card.find('ins.card-flight__time').text().trim();
        let estimatedAt: string | null = null;
        if (updated && /^\d{2}:\d{2}$/.test(updated) && !/^departed|^arrived/i.test(status ?? '')) {
          let estimated = DateTime.fromISO(`${date}T${updated}`, { zone: 'Europe/Tallinn' });
          if (+estimated < +scheduled - 12 * 3600000) estimated = estimated.plus({ days: 1 });
          estimatedAt = estimated.toUTC().toISO();
        }
        flights.push({
          id: `${direction.data}:${id}`,
          number,
          airline: card.find('.card-flight__service-providers').text().trim() || null,
          destination,
          scheduledAt: scheduled.toUTC().toISO()!,
          estimatedAt,
          status,
          date,
          direction: direction.data,
        });
      });
  });
  return boardSchema.parse({
    dates: [...dates],
    flights: [...new Map(flights.map((row) => [row.id, row])).values()],
  });
}
export function airportStatus(status: string | null, language: 'et' | 'en' = 'et') {
  if (!status || language === 'en') return status;
  const terms: [RegExp, string][] = [
    [/^departed\b/i, 'Väljunud'],
    [/^estimated\b/i, 'Eeldatav'],
    [/^expected\b/i, 'Eeldatav'],
    [/^delayed\b/i, 'Hilineb'],
    [/^cancelled\b/i, 'Tühistatud'],
    [/^boarding\b/i, 'Pardaleminek'],
    [/^landed\b/i, 'Maandunud'],
    [/^arrived\b/i, 'Saabunud'],
    [/^on time\b/i, 'Õigeaegne'],
    [/^check[- ]?in open\b/i, 'Registreerimine avatud'],
    [/^check[- ]?in closed\b/i, 'Registreerimine lõppenud'],
    [/^gate closed\b/i, 'Värav suletud'],
    [/^gate open\b/i, 'Värav avatud'],
    [/^final call\b/i, 'Viimane kutse'],
    [/^diverted\b/i, 'Ümber suunatud'],
    [/^scheduled\b/i, 'Plaanijärgne'],
  ];
  for (const [pattern, label] of terms)
    if (pattern.test(status)) return status.replace(pattern, label).replace(/\bat\s+(?=\d)/i, '');
  return status;
}
export async function airport(
  direction: 'departures' | 'arrivals',
  date: string,
  language: 'et' | 'en' = 'et',
) {
  const result = await provider('airport-tll', 'daily:airport', 60000, boardSchema.parse, () =>
    sourceJson(boardUrl).then(parseAirport),
  );
  const available = Boolean(result.data?.dates.includes(date));
  return {
    airport: 'TLL' as const,
    direction,
    date,
    flights: (result.data?.flights ?? [])
      .filter((row) => row.date === date && row.direction === direction)
      .map(({ date: _date, direction: _direction, ...row }) => ({
        ...row,
        status: airportStatus(row.status, language),
      }))
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    ...dailyMeta(
      'airport-tll',
      boardUrl,
      result,
      available
        ? result.data?.flights.some((row) => row.date === date && row.direction === direction)
          ? null
          : 'NO_FLIGHTS'
        : result.data
          ? 'DATE_NOT_ADVERTISED'
          : null,
    ),
    attribution: language === 'et' ? 'Allikas: Tallinna lennujaam' : 'Source: Tallinn Airport',
    available: available && Boolean(result.data),
  };
}
