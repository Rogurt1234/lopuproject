import { DateTime } from 'luxon';
export const SOURCE_TIMEZONES: Record<string, string> = {
  'official-government': 'Europe/Tallinn',
  'official-health': 'Europe/Tallinn',
  'err-ru': 'Europe/Tallinn',
  'postimees-ru': 'Europe/Tallinn',
  'delfi-ru': 'Europe/Tallinn',
  'the-hindu': 'Asia/Kolkata',
  cna: 'Asia/Singapore',
  allafrica: 'Africa/Johannesburg',
  buenosaires: 'America/Argentina/Buenos_Aires',
  'abc-australia': 'Australia/Sydney',
  mercopress: 'America/Montevideo',
  'err-en': 'Europe/Tallinn',
  'err-et': 'Europe/Tallinn',
  postimees: 'Europe/Tallinn',
  delfi: 'Europe/Tallinn',
  bbc: 'Europe/London',
  'bbc-business': 'Europe/London',
  guardian: 'Europe/London',
  aljazeera: 'Asia/Qatar',
  dw: 'Europe/Berlin',
  france24: 'Europe/Paris',
  npr: 'America/New_York',
  ars: 'America/New_York',
  verge: 'America/New_York',
};
export type Publication = { publishedAt: Date; publishedAtEstimated: boolean };
export function publicationDate(
  values: readonly unknown[],
  timeZone: string,
  firstSeenAt: Date,
): Publication {
  const zone = DateTime.now().setZone(timeZone).isValid ? timeZone : 'UTC';
  for (const candidate of values) {
    if (typeof candidate !== 'string' || !candidate.trim()) continue;
    const raw = candidate.trim(),
      explicit = /(?:Z|[+-]\d{2}:?\d{2}|\b(?:GMT|UTC|UT|[ECMP][SD]T))$/i.test(raw);
    const options = { zone, setZone: true, locale: 'en' };
    const parsed = [
      DateTime.fromISO(raw, options),
      DateTime.fromRFC2822(raw, options),
      DateTime.fromHTTP(raw, options),
      DateTime.fromSQL(raw, options),
    ];
    if (!explicit) {
      const local = raw.replace(/^[A-Za-z]{3},?\s+/, '');
      for (const format of ['d LLL yyyy HH:mm:ss', 'd LLL yyyy HH:mm', 'd LLL yy HH:mm:ss'])
        parsed.push(DateTime.fromFormat(local, format, options));
    }
    const valid = parsed.find((d) => d.isValid);
    if (valid) return { publishedAt: valid.toJSDate(), publishedAtEstimated: false };
  }
  return { publishedAt: firstSeenAt, publishedAtEstimated: true };
}
export function mergePublication(
  existing: Publication & { firstSeenAt: Date },
  incoming: Publication,
): Publication {
  if (incoming.publishedAtEstimated)
    return {
      publishedAt: existing.publishedAtEstimated ? existing.firstSeenAt : existing.publishedAt,
      publishedAtEstimated: existing.publishedAtEstimated,
    };
  return {
    publishedAt: existing.publishedAtEstimated
      ? incoming.publishedAt
      : new Date(Math.min(+existing.publishedAt, +incoming.publishedAt)),
    publishedAtEstimated: false,
  };
}
