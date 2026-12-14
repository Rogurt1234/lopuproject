import { runJobs } from './index.js';
import { db } from '../db/client.js';
import { ingestMapLayers, cleanupMaps } from './maps.js';
import { seedSources } from '../services/maps/sources.js';
import { monitoredJob } from '../services/monitoring.js';
try {
  await runJobs();
  await seedSources();
  await monitoredJob('map-layers', ingestMapLayers);
  await monitoredJob('map-retention', cleanupMaps);
} finally {
  await db.$disconnect();
}
