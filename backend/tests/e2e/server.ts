import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createApp } from '../../src/app.js';
import { seed } from '../../src/db/seed.js';
import { loadFixtures } from '../../tests/mocks/fixtures.js';
import { db } from '../../src/db/client.js';
import { closeStreams } from '../../src/services/stream.js';
import { startStreamBroker } from '../../src/services/stream.js';
import { streamClientCount } from '../../src/services/stream.js';
import { createAgent } from '../../../device/agent/server.mjs';
import { assertTestDatabase } from '../../scripts/test-environment.mjs';

assertTestDatabase(process.env);
const testDirectory = process.env.HOMMIK_E2E_DIR;
if (
  !testDirectory ||
  path.dirname(testDirectory) !== process.cwd() ||
  !path.basename(testDirectory).startsWith('.test-e2e-')
)
  throw new Error('E2E server requires an isolated test directory');
await seed();
await loadFixtures();
const cloud = createApp().listen(Number(process.env.E2E_API_PORT ?? 3109), '127.0.0.1');
await once(cloud, 'listening');
const stopBroker = await startStreamBroker();
const folder = path.join(testDirectory, 'agent'),
  frontend = path.join(folder, 'frontend');
await mkdir(frontend, { recursive: true });
await writeFile(path.join(frontend, 'index.html'), await readFile('tests/e2e/display-client.html'));
await writeFile(
  path.join(folder, 'state.json'),
  JSON.stringify({
    deviceId: 'fixture-wall-display',
    deviceToken: 'f'.repeat(64),
    paired: true,
    generation: 1,
  }),
);
await writeFile(path.join(folder, 'bundle.json'), '{"version":"8.0.0"}');
const testConfig = {
  dataDir: folder,
  backendUrl: 'http://127.0.0.1:' + String(process.env.E2E_API_PORT ?? 3109),
  host: '127.0.0.1',
  port: Number(process.env.E2E_AGENT_PORT ?? 8788),
  localToken: 'a'.repeat(64),
  frontendDir: frontend,
  releaseRoot: path.join(folder, 'releases'),
  currentLink: path.join(folder, 'current'),
  updateHosts: [],
  allowInsecureLoopback: true,
  wifiInterface: 'test',
  hotspotInterface: 'test-ap',
  hotspotAddress: '192.0.2.1',
  displayOutput: 'test',
  touchDevice: '',
  labwcDir: path.join(folder, 'labwc'),
  timezone: 'Europe/Tallinn',
  agentVersion: '8.0.0',
  setupSecretFile: path.join(folder, 'setup-secret'),
  nightlyRestart: false,
};
let offline = false,
  upstreamConnections = 0;
const agent = await createAgent(testConfig, {
  background: process.env.SOAK === 'true',
  fetcher: async (...args: Parameters<typeof fetch>) => {
    if (offline) throw new Error('Simulated test-only outage');
    const response = await fetch(...args);
    if (response.ok && response.headers.get('content-type')?.includes('text/event-stream'))
      upstreamConnections++;
    return response;
  },
  runner: async (command, args) =>
    command === 'nmcli'
      ? args.includes('show')
        ? 'GENERAL.STATE:100 (connected)\nGENERAL.CONNECTION:Simulation\nIP4.ADDRESS[1]:192.0.2.10/24\n'
        : 'Simulation:80:*\n'
      : command === 'iw'
        ? 'signal: -50 dBm'
        : command === 'libinput'
          ? 'Capabilities: touch'
          : '',
});
agent.server.listen(testConfig.port, testConfig.host);
await once(agent.server, 'listening');
if (process.env.SOAK !== 'true') void agent.backend.stream();
const fixtureRefresh =
  process.env.SOAK === 'true' ? setInterval(() => void loadFixtures(), 300000) : undefined;
const control = createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/offline') {
    offline = true;
    agent.backend.streamAbort?.abort();
  } else if (req.method === 'POST' && req.url === '/online') {
    offline = false;
  } else if (req.url !== '/health') {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      ready: true,
      offline,
      agent: process.memoryUsage(),
      cpu: process.cpuUsage(),
      sseClients: streamClientCount(),
      resources: process.getActiveResourcesInfo().length,
      upstreamConnections,
      upstreamReconnects: Math.max(0, upstreamConnections - 1),
    }),
  );
}).listen(Number(process.env.E2E_CONTROL_PORT ?? 8790), '127.0.0.1');
await once(control, 'listening');
console.log('Hommik isolated browser/agent test server ready');
async function stop() {
  clearInterval(fixtureRefresh);
  await stopBroker();
  closeStreams();
  control.closeAllConnections();
  control.close();
  await agent.close();
  cloud.closeAllConnections();
  cloud.close();
  await db.$disconnect();
  process.exit(0);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
