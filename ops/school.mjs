import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { openSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { backend, frontend, root, nodeProcess, prepareSchool, runNode } from './school-packages.mjs';
import { atomicWrite, choosePort, ensureDatabase, localDatabase, migrateLegacyEnv, projectState } from './local-postgres.mjs';
import { findPython } from './find-python.mjs';

async function shortcut() {
  if (process.platform !== 'win32') throw new Error('See otsetee on mõeldud Windowsile.');
  const script = [
    '$ErrorActionPreference = "Stop"',
    '$shell = New-Object -ComObject WScript.Shell',
    '$desktop = [Environment]::GetFolderPath("DesktopDirectory")',
    '$link = $shell.CreateShortcut([IO.Path]::Combine($desktop, "Hommik.lnk"))',
    '$link.TargetPath = [IO.Path]::Combine($env:HOMMIK_SHORTCUT_ROOT, "K" + [char]228 + "ivita Hommik.bat")',
    '$link.WorkingDirectory = $env:HOMMIK_SHORTCUT_ROOT',
    '$link.Description = "Hommik"',
    '$link.Save()',
  ].join('; ');
  await new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      env: { ...process.env, HOMMIK_SHORTCUT_ROOT: root }, stdio: 'inherit', windowsHide: true,
    });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error('Otseteed ei õnnestunud luua.')));
  });
  console.log('Hommiku otsetee on töölaual.');
}

function openBrowser(url, log) {
  const [command, args] = process.platform === 'win32'
    ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const child = spawn(command, args, { windowsHide: true, stdio: ['ignore', log, log] });
  child.on('error', () => console.log('Ava brauseris ' + url));
  child.unref();
}

function validMarker(marker) {
  return Number.isInteger(marker?.port) && marker.port >= 56000 && marker.port < 56100 &&
    Number.isInteger(marker.pid) && marker.pid > 0 && /^[a-f0-9]{64}$/.test(marker.token);
}

async function stopExisting(markerFile) {
  const raw = await readFile(markerFile, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!raw) { console.log('Hommik ei tööta.'); return; }
  const marker = JSON.parse(raw);
  if (!validMarker(marker)) throw new Error('Hommiku käivitusoleku fail on vigane.');
  try {
    const response = await fetch('http://127.0.0.1:' + marker.port + '/stop', {
      method: 'POST', headers: { Authorization: 'Bearer ' + marker.token },
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) throw new Error('Invalid launcher response');
    for (let attempt = 0; attempt < 120; attempt++) {
      if (!(await readFile(markerFile, 'utf8').catch(() => null))) {
        console.log('Hommik on peatatud.');
        return;
      }
      await delay(250);
    }
    throw new Error('Peatamine võtab tavalisest kauem aega.');
  } catch {
    throw new Error('Käivitusaken ei vasta. Kui see on avatud, vajuta seal Ctrl+C.');
  }
}

async function waitReady(url, ready, signal) {
  for (let attempt = 0; attempt < 300; attempt++) {
    signal.throwIfAborted();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1200) });
      if (response.ok && (!ready || (await response.json()).status === 'ready')) return;
    } catch {}
    await delay(400, undefined, { signal });
  }
  throw new Error('Hommik ei jõudnud valmisolekusse.');
}

async function waitForLiveData(site, signal) {
  const deadline = performance.now() + 90_000;
  let lastMessage = -Infinity;
  let previous = '';
  while (performance.now() < deadline) {
    signal.throwIfAborted();
    try {
      const remaining = Math.max(1, Math.floor(deadline - performance.now()));
      const response = await fetch(site + '/health/startup', {
        signal: AbortSignal.any([signal, AbortSignal.timeout(Math.min(1500, remaining))]),
      });
      if (response.ok) {
        const { news, electricity } = await response.json();
        if (news && electricity) {
          console.log('Uudised ja tänased elektrihinnad on olemas.');
          return;
        }
        const status = 'Uudised: ' + (news ? 'valmis' : 'laadimisel') +
          ', tänased elektrihinnad: ' + (electricity ? 'valmis' : 'laadimisel');
        if (status !== previous || performance.now() - lastMessage >= 10_000) {
          console.log(status);
          previous = status;
          lastMessage = performance.now();
        }
      }
    } catch {
      signal.throwIfAborted();
    }
    await delay(Math.min(1500, Math.max(0, deadline - performance.now())), undefined, { signal });
  }
  console.log('Osa andmeid pole veel saadaval. Hommik avaneb ja jätkab laadimist.');
}

async function startForecast(state, port, env, launch, signal) {
  const interpreter = await findPython();
  signal.throwIfAborted();
  if (!interpreter) {
    console.log('Prognoosi jaoks paigalda Python 3.12 või uuem. Elektrihindade ajaloo laadimine jätkub.');
    return;
  }
  console.log('Prognoosi jaoks valmistatakse ette Pythoni keskkond.');
  launch([path.join(root, 'ops', 'forecast-local.mjs'), interpreter.command,
    JSON.stringify(interpreter.args), path.join(state.run, 'forecast-python'), String(port)],
    { cwd: path.join(root, 'forecast'), env }, true);
}

async function start(state, markerFile) {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Vaja on Node.js 24 LTS-i. https://nodejs.org/en/download');
  await mkdir(state.run, { recursive: true, mode: 0o700 });
  const controlPort = await choosePort(56000, '127.0.0.1', 100);
  const marker = { pid: process.pid, port: controlPort, token: randomBytes(32).toString('hex') };
  try { await writeFile(markerFile, JSON.stringify(marker), { flag: 'wx', mode: 0o600 }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const previous = JSON.parse(await readFile(markerFile, 'utf8'));
    if (!validMarker(previous)) throw new Error('Hommiku käivitusoleku fail on vigane.');
    try { process.kill(previous.pid, 0); }
    catch (failure) {
      if (failure.code !== 'ESRCH') throw failure;
      await rm(markerFile);
      return start(state, markerFile);
    }
    throw new Error('Hommik juba töötab või käivitub selles projektis.');
  }
  const logfile = path.join(state.run, 'hommik.log');
  const log = openSync(logfile, 'a', 0o600);
  const controller = new AbortController();
  const children = [];
  let database;
  const cancel = () => controller.abort();
  const signalNames = process.platform === 'win32' ? ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP'] : ['SIGINT', 'SIGTERM', 'SIGHUP'];
  for (const signal of signalNames) process.on(signal, cancel);
  const control = createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/stop' ||
        req.headers.authorization !== 'Bearer ' + marker.token) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(202).end();
    cancel();
  });
  const launch = (args, options, optional = false) => {
    const child = nodeProcess(args, { ...options, log });
    children.push(child);
    child.on('error', error => {
      if (optional) console.log('Prognoositeenus ei käivitunud. Vt logi.');
      else controller.abort(error);
    });
    child.on('exit', code => {
      if (controller.signal.aborted) return;
      if (optional) console.log('Prognoositeenus peatus. Vt logi.');
      else controller.abort(new Error(args[0] + ' exited with code ' + code));
    });
  };
  try {
    await new Promise((resolve, reject) => {
      control.once('error', reject);
      control.listen(controlPort, '127.0.0.1', resolve);
    });
    console.log('Hommik käivitub. Esimesel korral laaditakse paketid alla.');
    console.log('Logi: ' + logfile);
    await prepareSchool({ log, stamp: path.join(state.run, 'packages-ready') });
    controller.signal.throwIfAborted();
    const envFile = path.join(backend, '.env');
    const configSource = await readFile(envFile, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return '';
    });
    const { parse } = await import('../backend/node_modules/dotenv/lib/main.js');
    const configuredEnv = { ...parse(configSource), ...process.env };
    const configured = configuredEnv.DATABASE_URL;
    const isLocal = !configured || configured.startsWith('file:') ||
      ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(configured).hostname);
    database = await localDatabase(state, { configured: isLocal ? configured : undefined,
      forceEmbedded: process.env.HOMMIK_DATABASE === 'embedded', log });
    const host = (await lookup('localhost')).address;
    const webPort = await choosePort(5173, host);
    const apiPort = await choosePort(3102, '127.0.0.1');
    const studioPort = await choosePort(5555, '127.0.0.1');
    const site = 'http://localhost:' + webPort;
    const secretFile = path.join(state.run, 'secrets.env');
    let secretText = await readFile(secretFile, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (secretText === null) {
      secretText = [
        'SESSION_SECRET=' + randomBytes(32).toString('hex'),
        'INTEGRATIONS_KEY=' + randomBytes(32).toString('base64'),
        'FORECAST_SERVICE_TOKEN=' + randomBytes(32).toString('hex'),
      ].join('\n') + '\n';
      await atomicWrite(secretFile, secretText);
    }
    const secrets = parse(secretText);
    const forecastPort = configuredEnv.FORECAST_SERVICE_URL ? null : await choosePort(8010, '127.0.0.1');
    const env = {
      ...configuredEnv,
      SESSION_SECRET: configuredEnv.SESSION_SECRET && !configuredEnv.SESSION_SECRET.startsWith('replace-')
        ? configuredEnv.SESSION_SECRET : secrets.SESSION_SECRET,
      INTEGRATIONS_KEY: configuredEnv.INTEGRATIONS_KEY || secrets.INTEGRATIONS_KEY,
      FORECAST_SERVICE_TOKEN: configuredEnv.FORECAST_SERVICE_TOKEN || secrets.FORECAST_SERVICE_TOKEN,
      FORECAST_SERVICE_URL: configuredEnv.FORECAST_SERVICE_URL || 'http://127.0.0.1:' + forecastPort,
      FORECAST_DATA_DIR: path.resolve(backend, configuredEnv.FORECAST_DATA_DIR || path.join(state.run, 'forecast')),
      DATABASE_URL: database.url,
      NODE_ENV: 'development', HOST: '127.0.0.1', PORT: String(apiPort),
      PUBLIC_APP_URL: site, VITE_ORIGIN: site, ADMIN_EMAILS: configuredEnv.ADMIN_EMAILS ?? 'radevall@mail.ee',
      JOBS_ENABLED: 'true', MAP_JOBS_ENABLED: 'true', FORECAST_ENABLED: 'true',
      DOTENV_CONFIG_PATH: '.hommik-school-unused-env',
      MEDIA_DIR: path.join(state.run, 'media'), NARRATION_DIR: path.join(state.run, 'narration'),
    };
    await ensureDatabase(env.DATABASE_URL);
    await runNode(['scripts/database.mjs', 'migrate'], { cwd: backend, env, log });
    if (database.legacy) await migrateLegacyEnv(envFile, configSource, database.url, state);
    controller.signal.throwIfAborted();
    launch(['--import', 'tsx', 'src/server.ts'], { cwd: backend, env });
    if (forecastPort) void startForecast(state, forecastPort, env, launch, controller.signal).catch(error => {
      if (!controller.signal.aborted) console.log('Prognoositeenus: ' + error.message);
    });
    launch(['node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', String(webPort), '--strictPort'], {
      cwd: frontend, env: { ...process.env, VITE_API_PROXY_TARGET: 'http://127.0.0.1:' + apiPort, VITE_API_ORIGIN: '' },
    });
    launch(['node_modules/prisma/build/index.js', 'studio', '--schema', 'prisma/schema.prisma',
      '--hostname', '127.0.0.1', '--port', String(studioPort), '--browser', 'none'], { cwd: backend, env });
    await waitReady(site + '/health/ready', true, controller.signal);
    await waitReady(site, false, controller.signal);
    await waitReady(site + '/src/main.tsx', false, controller.signal);
    await waitReady('http://127.0.0.1:' + studioPort, false, controller.signal);
    await waitForLiveData(site, controller.signal);
    console.log('\nHommik töötab – ära sulge seda akent.');
    console.log('Ava: ' + site);
    console.log('Andmebaas (Prisma Studio): http://127.0.0.1:' + studioPort);
    console.log('Peatamiseks ava Peata Hommik.bat või vajuta Ctrl+C.');
    if (process.env.HOMMIK_OPEN_BROWSER !== 'false') openBrowser(site, log);
    await new Promise(resolve => {
      if (controller.signal.aborted) resolve();
      else controller.signal.addEventListener('abort', resolve, { once: true });
    });
    if (controller.signal.reason?.name !== 'AbortError') throw controller.signal.reason;
  } finally {
    await Promise.all(children.map(async child => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      if (process.platform !== 'win32' || !child.pid) {
        child.kill();
        return;
      }
      await new Promise(resolve => {
        const stop = spawn('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], {
          stdio: 'ignore', windowsHide: true,
        });
        stop.once('error', () => { child.kill(); resolve(); });
        stop.once('close', resolve);
      });
    }));
    await Promise.all(children.map(child => child.exitCode !== null || child.signalCode !== null
      ? null : Promise.race([new Promise(resolve => child.once('close', resolve)), delay(3000)])));
    try { await database?.stop(); }
    finally {
      control.close();
      for (const signal of signalNames) process.off(signal, cancel);
      const current = await readFile(markerFile, 'utf8').catch(() => null);
      if (current && JSON.parse(current).token === marker.token) await rm(markerFile);
      const { closeSync } = await import('node:fs');
      closeSync(log);
    }
  }
}

try {
  if (process.argv.includes('--shortcut')) await shortcut();
  else {
    const state = await projectState(root);
    const mark = path.join(state.run, 'launcher.json');
    if (process.argv.includes('--stop')) await stopExisting(mark);
    else await start(state, mark);
  }
} catch (error) {
  if (error?.name !== 'AbortError') {
    console.error('Hommik: ' + (error?.message || 'Käivitamisel tekkis viga.'));
    process.exitCode = 1;
  }
}
