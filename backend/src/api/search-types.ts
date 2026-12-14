import { z } from 'zod';
const o = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict(),
  s = z.string(),
  n = z.number();
export const searchGroup = <T extends z.ZodType>(item: T) =>
  o({
    items: z.array(item),
    total: n.int().nonnegative(),
    totalExact: z.boolean(),
    match: z.enum(['exact', 'fuzzy', 'none']),
  });
export const searchInstrumentSchema = o({ symbol: s, name: s, exchange: s, currency: s, kind: s });
export const searchCountrySchema = o({
  iso2: s,
  name: s,
  name_et: s,
  name_en: s,
  capital: s.nullable(),
  lat: n,
  lon: n,
});
export const searchStopSchema = o({ id: s, name: s, lat: n, lon: n, code: s.nullable() });
