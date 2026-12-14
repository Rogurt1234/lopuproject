import { seed } from '../src/db/seed.js';
import { db } from '../src/db/client.js';
try {
  await seed();
  console.log('Seeded 15 cities, news sources and all 366 calendar days.');
} finally {
  await db.$disconnect();
}
