import { db } from '../src/db/client.js';
import { backfillGeotags } from '../src/services/geotagging.js';
import { synchronizeEvents } from '../src/services/events.js';
try {
  const updated = await backfillGeotags();
  await db.newsRanking.deleteMany();
  await synchronizeEvents({ backfill: true });
  console.log(JSON.stringify({ updated }));
} finally {
  await db.$disconnect();
}
