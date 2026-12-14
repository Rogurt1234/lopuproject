import { createApp } from '../../src/app.js';
import { db } from '../../src/db/client.js';
import { seed } from '../../src/db/seed.js';
import { assertTestDatabase } from '../../scripts/test-environment.mjs';
import { loadFixtures } from '../mocks/fixtures.js';

assertTestDatabase(process.env);
await seed();
await loadFixtures();
const server = createApp().listen(Number(process.env.PORT), '127.0.0.1');
function stop() {
  server.close(async () => {
    await db.$disconnect();
    process.exit(0);
  });
  server.closeAllConnections();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
