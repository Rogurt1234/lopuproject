import { parseArgs } from 'node:util';
import { z } from 'zod';
import { db } from '../src/db/client.js';
import { collectForecastData, collectionKinds } from '../src/services/forecast/collection.js';
import { monitoredJob } from '../src/services/monitoring.js';
const { values } = parseArgs({
    options: {
      from: { type: 'string' },
      to: { type: 'string' },
      kinds: { type: 'string' },
      force: { type: 'boolean', default: false },
    },
  }),
  date = z.iso.date();
try {
  const result = await monitoredJob(
    'forecast-collection',
    () =>
      collectForecastData({
        from: values.from ? new Date(date.parse(values.from) + 'T00:00:00Z') : undefined,
        to: values.to ? new Date(date.parse(values.to) + 'T00:00:00Z') : undefined,
        kinds: values.kinds
          ? z.array(z.enum(collectionKinds)).parse(values.kinds.split(','))
          : undefined,
        force: values.force,
      }),
    'manual',
  );
  process.stdout.write(JSON.stringify(result) + '\n');
} finally {
  await db.$disconnect();
}
