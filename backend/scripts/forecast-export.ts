import { db } from '../src/db/client.js';
import { exportForecastDataset } from '../src/services/forecast/dataset.js';
try {
  process.stdout.write(JSON.stringify(await exportForecastDataset()) + '\n');
} finally {
  await db.$disconnect();
}
