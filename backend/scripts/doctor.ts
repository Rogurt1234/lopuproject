import 'dotenv/config';
import { access, readFile, readdir, statfs } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { readEnvironment } from '../src/env-schema.js';
import { within } from '../src/lib/deadline.js';

type Row = { check: string; status: 'ok' | 'warn' | 'fail'; detail: string; fix: string };
const rows: Row[] = [];
const add = (check: string, status: Row['status'], detail: string, fix = '—') =>
  rows.push({ check, status, detail, fix });
const { result: parsed, warnings } = readEnvironment(process.env);
for (const warning of warnings)
  add(
    'env.' + warning.key,
    'warn',
    warning.message,
    'Optional feature disabled; correct this variable to enable it',
  );
const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
add(
  'Node',
  major > 20 || (major === 20 && minor >= 19) ? 'ok' : 'fail',
  process.version,
  'Install Node >=20.19',
);
if (!parsed.success) {
  for (const issue of parsed.error.issues)
    add(
      'env.' + issue.path.join('.'),
      'fail',
      issue.message,
      'Set this variable in backend/.env; see .env.example',
    );
} else {
  add('Required environment', 'ok', 'DATABASE_URL/default; SESSION_SECRET >=32 characters');
  const { config } = await import('../src/config.js');
  if (config.NODE_ENV !== 'production' &&
      /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i.test(new URL(config.PUBLIC_APP_URL).hostname))
    add(
      'Phone setup URL',
      'warn',
      'PUBLIC_APP_URL points to loopback and cannot be opened from a phone.',
      'Set PUBLIC_APP_URL and VITE_ORIGIN to your LAN origin and run Vite with --host 0.0.0.0.',
    );
  const client = await import('../src/db/client.js').catch(() => null);
  if (!client)
    add(
      'Prisma client',
      'fail',
      'Client unavailable or not generated',
      'npm run db:generate; check npm install',
    );
  else {
    const { db } = client;
    const { checkDatabaseReadiness, databaseReadiness } = await import(
      '../src/services/database-readiness.js'
    );
    const { capabilities } = await import('../src/services/capabilities.js');
    const { SOURCES } = await import('../src/db/seed.js');
    try {
      const disk = await statfs(process.cwd());
      const bytes = disk.bavail * disk.bsize;
      add(
        'Free disk',
        bytes >= 2 * 1024 ** 3 ? 'ok' : 'warn',
        (bytes / 1024 ** 3).toFixed(2) + ' GiB',
        'Free 2 GiB before bulk GTFS import; retain the main database',
      );
      add(
        'Database + migration checksums',
        (await checkDatabaseReadiness()) ? 'ok' : 'fail',
        databaseReadiness.reason,
        'npm run db:migrate; check DATABASE_URL and disk space',
      );
      if (databaseReadiness.reason === 'ok') {
        const { Prisma } = await import('@prisma/client');
        let failedModel = '';
        try {
          await within(
            (async () => {
              const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
              for (const model of Prisma.dmmf.datamodel.models) {
                failedModel = model.name;
                const columns = model.fields
                  .filter((field) => field.kind !== 'object')
                  .map((field) =>
                    quote(
                      'dbName' in field && typeof field.dbName === 'string'
                        ? field.dbName
                        : field.name,
                    ),
                  );
                await db.$queryRawUnsafe(
                  'SELECT ' +
                    columns.join(',') +
                    ' FROM ' +
                    quote(model.dbName ?? model.name) +
                    ' LIMIT 0',
                );
              }
            })(),
            8000,
          );
          add('Schema structure', 'ok', 'Every Prisma model/table column is readable');
          const migrationFolder = path.resolve('prisma/migrations');
          const expected = new Set<string>();
          for (const migration of (await readdir(migrationFolder))
            .filter((name) => /^\d/.test(name))
            .sort()) {
            const sql = await readFile(
              path.join(migrationFolder, migration, 'migration.sql'),
              'utf8',
            );
            for (const match of sql.matchAll(
              /\b(CREATE(?: UNIQUE)? INDEX|DROP INDEX)\s+(?:IF (?:NOT )?EXISTS\s+)?"?([A-Za-z0-9_]+)"?/g,
            )) {
              if (match[1]!.startsWith('DROP')) expected.delete(match[2]!);
              else expected.add(match[2]!);
            }
          }
          const indexes = await db.$queryRaw<
            { name: string }[]
          >`SELECT indexname AS name FROM pg_indexes WHERE schemaname=current_schema()`;
          const names = new Set(indexes.map((index) => index.name));
          const missing = [...expected].filter((name) => !names.has(name));
          add(
            'Migration indexes',
            missing.length ? 'fail' : 'ok',
            missing.length
              ? 'Missing: ' + missing.slice(0, 6).join(', ')
              : expected.size + ' migration-defined indexes present',
            'Inspect schema drift; apply a corrective migration without resetting user data',
          );
        } catch {
          add(
            'Schema structure',
            'fail',
            'Missing/unreadable model columns: ' + failedModel,
            'Inspect schema drift; restore/migrate without resetting user data',
          );
        }
      }
      const python = spawnSync(
        path.resolve(
          '../forecast/.venv',
          process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
        ),
        ['--version'],
        { encoding: 'utf8', timeout: 5000, windowsHide: true },
      );
      add(
        'Forecast Python',
        python.status === 0 ? 'ok' : 'warn',
        python.status === 0 ? python.stdout.trim() : 'Virtual environment unavailable',
        'npm run setup from the repository root',
      );
      if (process.env.npm_execpath) {
        const dependencies = spawnSync(
          process.execPath,
          [process.env.npm_execpath, 'ls', '--omit=dev', '--depth=0', '--json'],
          { encoding: 'utf8', timeout: 8000, windowsHide: true },
        );
        add(
          'Dependency versions',
          dependencies.status === 0 ? 'ok' : 'fail',
          dependencies.status === 0
            ? 'Installed production dependencies satisfy package.json'
            : 'Dependency conflict or missing package',
          'npm install in backend, then npm run db:generate',
        );
      }
      const listening = await new Promise<boolean>((resolve) => {
        const socket = createConnection({ port: config.PORT, host: config.HOST });
        socket.setTimeout(1500);
        const done = (ok: boolean) => {
          socket.destroy();
          resolve(ok);
        };
        socket.once('connect', () => done(true));
        socket.once('error', () => done(false));
        socket.once('timeout', () => done(false));
      });
      add(
        'Backend port ' + config.PORT,
        listening ? 'ok' : 'fail',
        listening ? 'Listening' : 'No listener',
        'Run npm run dev:all from the repository root',
      );
      const frontendPresent = await access('../frontend/package.json').then(
        () => true,
        () => false,
      );
      if (!frontendPresent)
        add(
          'Frontend proxy',
          'warn',
          'Frontend package is not checked out; API-only development',
          'Have its owner check out the frontend when needed',
        );
      else {
        const frontendEnv = await readFile('../frontend/.env', 'utf8').catch(() => '');
        const target =
          process.env.VITE_API_PROXY_TARGET ??
          /^VITE_API_PROXY_TARGET=(.*)$/m.exec(frontendEnv)?.[1]?.trim() ??
          `http://127.0.0.1:${config.PORT}`;
        try {
          const parsed = new URL(target),
            proxyPort = Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80));
          add(
            'Frontend proxy',
            ['http:', 'https:'].includes(parsed.protocol) && proxyPort === config.PORT
              ? 'ok'
              : 'fail',
            parsed.origin,
            `Set VITE_API_PROXY_TARGET=http://127.0.0.1:${config.PORT} and restart Vite`,
          );
        } catch {
          add(
            'Frontend proxy',
            'fail',
            'Invalid VITE_API_PROXY_TARGET',
            'Use an absolute HTTP(S) API origin',
          );
        }
      }
      for (const feature of capabilities())
        add(
          'Feature ' + feature.id,
          feature.enabled && !feature.missing.length ? 'ok' : 'warn',
          feature.enabled ? 'enabled' : 'disabled',
          feature.missing.length ? 'Optional: set ' + feature.missing.join(', ') : '—',
        );
      const probes: [string, string][] = [
        ...SOURCES.map((source) => ['RSS ' + source.id, source.feedUrl] as [string, string]),
        [
          'weather',
          'https://api.open-meteo.com/v1/forecast?latitude=59.437&longitude=24.754&current=temperature_2m',
        ],
        ['currency', 'https://api.frankfurter.dev/v1/latest?base=EUR'],
        ['electricity', 'https://dashboard.elering.ee/api/nps/price'],
        ['USGS', 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson'],
        ['EONET', 'https://eonet.gsfc.nasa.gov/api/v3/events?limit=1'],
        ['GDACS', 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP?eventtype=EQ'],
        ['GDELT', 'https://data.gdeltproject.org/gdeltv2/lastupdate.txt'],
        ['Meteoalarm', 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-estonia'],
        ['Estonian warnings', 'https://www.ilmateenistus.ee/ilma_andmed/xml/hoiatus.php'],
        ['FIRMS documentation', 'https://firms.modaps.eosdis.nasa.gov/api/area/'],
        ['AIS documentation', 'https://aisstream.io/documentation'],
        ['OpenSky terms', 'https://opensky-network.org/about/terms-of-use'],
        ['Baltic grid', 'https://dashboard.elering.ee/api/transmission/cross-border/latest'],
        ['Countries', 'https://restcountries.com/v3.1/alpha/EE'],
        ['World Bank', 'https://api.worldbank.org/v2/country/EE?format=json'],
        ['Statistics Estonia', 'https://andmed.stat.ee/api/v1/en/stat'],
        ['Travel advisory', 'https://reisitargalt.vm.ee/'],
        [
          'ECB',
          'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html',
        ],
        ['Fed', 'https://www.federalreserve.gov/monetarypolicy/openmarket.htm'],
        ['BoE', 'https://www.bankofengland.co.uk/boeapps/database/Bank-Rate.asp'],
        [
          'Eurostat',
          'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_manr?geo=EE&coicop=CP00&unit=RCH_A&lastTimePeriod=1',
        ],
        ['National GTFS (range)', 'https://eu-gtfs.remix.com/estonia_unified_gtfs.zip'],
        ['Tallinn transit', 'https://transport.tallinn.ee/data/stops.txt'],
        ['Airport', 'https://airport.ee/wp-json/airport/v1/flights?id=18&type=&filter=&lang=en'],
        ['Roads', 'https://tarktee.ee/'],
        ['Radar', 'https://api.rainviewer.com/public/weather-maps.json'],
        [
          'Air quality',
          'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=59.437&longitude=24.754&current=us_aqi',
        ],
        ['Aurora', 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'],
        ['Forecast service', config.FORECAST_SERVICE_URL + '/health'],
      ];
      if (!process.argv.includes('--offline')) {
        let next = 0;
        await Promise.all(
          Array.from({ length: 6 }, async () => {
            while (next < probes.length) {
              const [name, url] = probes[next++]!;
              try {
                const response = await fetch(url, {
                  signal: AbortSignal.timeout(8000),
                  headers: { Range: 'bytes=0-4095', 'User-Agent': 'Hommik doctor/10' },
                });
                await response.body?.cancel();
                add(
                  'Source ' + name,
                  response.ok ? 'ok' : 'warn',
                  'HTTP ' + response.status,
                  response.ok
                    ? '—'
                    : 'Inspect provider availability/terms; cached real data remains usable',
                );
              } catch {
                add(
                  'Source ' + name,
                  'warn',
                  'Unreachable within 8s',
                  'Check provider/network; API must remain available',
                );
              }
            }
          }),
        );
      }
    } finally {
      await within(db.$disconnect(), 3000).catch(() => undefined);
    }
  }
}
const table =
  '| Check | Status | Detail | Fix |\n|---|---|---|---|\n' +
  rows
    .map(
      (row) =>
        '| ' +
        [row.check, row.status, row.detail, row.fix]
          .map((value) => value.replaceAll('|', '/').replaceAll('\n', ' '))
          .join(' | ') +
        ' |',
    )
    .join('\n') +
  '\n';
console.log(table);
if (rows.some((row) => row.status === 'fail')) process.exitCode = 1;
