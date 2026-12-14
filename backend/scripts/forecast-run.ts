import { parseArgs } from 'node:util';
import { z } from 'zod';
import { db } from '../src/db/client.js';
import { monitoredJob } from '../src/services/monitoring.js';
import {
  registerForecastVersion,
  retrainForecast,
  refreshForecastSnapshot,
} from '../src/services/forecast/refresh.js';
const { values } = parseArgs({
  options: { action: { type: 'string', default: 'refresh' }, version: { type: 'string' } },
});
try {
  const action = z.enum(['train', 'register', 'refresh']).parse(values.action),
    result = await monitoredJob(
      'forecast-' + action,
      async () =>
        action === 'train'
          ? retrainForecast()
          : action === 'refresh'
            ? refreshForecastSnapshot()
            : registerForecastVersion(z.string().parse(values.version)),
      'manual',
    );
  process.stdout.write(JSON.stringify(result) + '\n');
} finally {
  await db.$disconnect();
}
