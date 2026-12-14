import { db } from './client.js';
import { createHash } from 'node:crypto';
import countries from '../../prisma/data/gazetteer-countries.json' with { type: 'json' };
import cities from '../../prisma/data/gazetteer-cities.json' with { type: 'json' };
export async function seedGazetteer() {
  const version = createHash('sha256')
      .update(JSON.stringify([countries, cities]))
      .digest('hex'),
    previous = await db.apiCache.findUnique({ where: { key: 'system:gazetteer' } });
  if (
    JSON.stringify(previous?.payload) === JSON.stringify({ version }) &&
    (await db.gazetteerCountry.count()) === countries.length &&
    (await db.gazetteerCity.count()) === cities.length
  )
    return;
  for (let i = 0; i < countries.length; i += 100)
    await db.$transaction(
      countries.slice(i, i + 100).map((country) =>
        db.gazetteerCountry.upsert({
          where: { iso2: country.iso2 },
          create: country,
          update: country,
        }),
      ),
    );
  for (let i = 0; i < cities.length; i += 100)
    await db.$transaction(
      cities
        .slice(i, i + 100)
        .map((city) =>
          db.gazetteerCity.upsert({ where: { id: city.id }, create: city, update: city }),
        ),
    );
  const fetchedAt = new Date(),
    data = { payload: { version }, fetchedAt, expiresAt: new Date('2100-01-01') };
  await db.apiCache.upsert({
    where: { key: 'system:gazetteer' },
    create: { key: 'system:gazetteer', ...data },
    update: data,
  });
}
