import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, realpath, rename, writeFile, rm, rmdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

export const defaultDatabase = 'postgresql://hommik:hommik-local@127.0.0.1:5432/hommik';
const loopback = new Set(['127.0.0.1', 'localhost', '[::1]']);

export async function projectState(root, env = process.env) {
  const identity = await realpath(root);
  const namespace = createHash('sha256').update(process.platform === 'win32' ? identity.toLowerCase() : identity).digest('hex').slice(0, 12);
  const base = path.resolve(env.HOMMIK_STATE_DIR || (process.platform === 'win32'
    ? path.join(env.LOCALAPPDATA || path.join(homedir(), 'AppData', 'Local'), 'Hommik')
    : process.platform === 'darwin'
      ? path.join(homedir(), 'Library', 'Application Support', 'Hommik')
      : path.join(env.XDG_DATA_HOME || path.join(homedir(), '.local', 'share'), 'Hommik')));
  await mkdir(base, { recursive: true, mode: 0o700 });
  const absolute = await realpath(base);
  if (/(^|[\\/])OneDrive(?:[^\\/]*)([\\/]|$)/i.test(absolute) ||
      path.relative(identity, absolute).split(path.sep)[0] !== '..' && !path.isAbsolute(path.relative(identity, absolute)))
    throw new Error('Hommik state must be stored outside the project and OneDrive.');
  return { namespace, base: absolute, db: path.join(absolute, 'db', namespace), run: path.join(absolute, 'runs', namespace) };
}

export function portAvailable(port, host = '127.0.0.1') {
  return new Promise(resolve => {
    const listener = createServer().unref();
    listener.once('error', () => resolve(false));
    listener.listen(port, host, () => listener.close(() => resolve(true)));
  });
}

export async function choosePort(first, host, count = 40) {
  for (let port = first; port < first + count; port++) if (await portAvailable(port, host)) return port;
  throw new Error('No local port available near ' + first);
}

export async function atomicWrite(file, text) {
  const stage = file + '.' + randomBytes(8).toString('hex') + '.tmp';
  await writeFile(stage, text, { flag: 'wx', mode: 0o600 });
  try { await rename(stage, file); }
  finally { await rm(stage, { force: true }); }
}

function maintenance(url) {
  const base = new URL(url);
  base.pathname = '/postgres';
  base.searchParams.delete('schema');
  return base;
}

async function databaseConnection(url, run) {
  const { Client } = await import('pg');
  const client = new Client({ connectionString: String(url), connectionTimeoutMillis: 1200, statement_timeout: 4500 });
  client.on('error', () => {});
  try {
    await client.connect();
    return await run(client);
  } finally {
    await client.end().catch(() => {});
  }
}

async function reachable(url) {
  try {
    await databaseConnection(url, client => client.query('SELECT 1'));
    return true;
  } catch { return false; }
}

export async function ensureDatabase(url) {
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  if (name !== 'hommik') throw new Error('Unexpected database name for local creation.');
  await databaseConnection(maintenance(url), async client => {
    if ((await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name])).rowCount) return;
    try { await client.query('CREATE DATABASE ' + client.escapeIdentifier(name)); }
    catch (error) { if (error.code !== '42P04' && error.code !== '23505') throw error; }
  });
}

function execute(command, args, log) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, stdio: ['ignore', log, log] });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(path.basename(command) + ' exited with code ' + code)));
  });
}

async function startEmbedded(state, io) {
  const directory = state.db;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const credentialsFile = path.join(directory, 'connection.json');
  const data = path.join(directory, 'data');
  const initialPort = 55433 + Number.parseInt(state.namespace.slice(0, 4), 16) % 150;
  const chooseDatabasePort = async () => {
    try { return await choosePort(initialPort, '127.0.0.1', 55583 - initialPort); }
    catch { return choosePort(55433, '127.0.0.1', initialPort - 55433); }
  };
  let credentials;
  try {
    credentials = JSON.parse(await readFile(credentialsFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' || existsSync(path.join(data, 'PG_VERSION'))) throw error;
    const candidate = { password: randomBytes(32).toString('hex'), port: await chooseDatabasePort() };
    try { await writeFile(credentialsFile, JSON.stringify(candidate), { flag: 'wx', mode: 0o600 }); }
    catch (failure) { if (failure.code !== 'EEXIST') throw failure; }
    credentials = JSON.parse(await readFile(credentialsFile, 'utf8'));
  }
  if (!/^[0-9a-f]{64}$/.test(credentials.password) || !Number.isInteger(credentials.port) ||
      credentials.port < 55433 || credentials.port >= 55583)
    throw new Error('Invalid local PostgreSQL connection file. Existing data was preserved.');
  const url = new URL(defaultDatabase);
  url.port = String(credentials.port);
  url.password = credentials.password;
  if (await reachable(maintenance(url))) {
    await ensureDatabase(url);
    return { url: url.href, embedded: true, stop: async () => {} };
  }
  const lock = path.join(directory, 'launch');
  try { await mkdir(lock); }
  catch (error) { if (error.code === 'EEXIST') throw new Error('Another Hommik instance is starting the local database.'); throw error; }
  let server;
  try {
    const architecture = process.platform === 'win32' ? 'windows-' + process.arch : process.platform + '-' + process.arch;
    const { initdb, postgres, pg_ctl } = await import('@embedded-postgres/' + architecture);
    const fresh = !existsSync(path.join(data, 'PG_VERSION'));
    if (fresh) {
      const file = path.join(directory, 'init-' + randomBytes(8).toString('hex') + '.pw');
      await writeFile(file, credentials.password + '\n', { mode: 0o600, flag: 'wx' });
      try {
        await execute(initdb, ['-D', data, '-U', 'hommik', '--pwfile=' + file,
          '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C'], io);
      } finally { await rm(file, { force: true }); }
    }
    if (!(await portAvailable(credentials.port))) {
      if (!fresh) throw new Error('The saved embedded PostgreSQL port is occupied. No database was changed.');
      credentials.port = await chooseDatabasePort();
      await atomicWrite(credentialsFile, JSON.stringify(credentials));
      url.port = String(credentials.port);
    }
    const args = ['-D', data, '-p', String(credentials.port), '-h', '127.0.0.1'];
    if (process.platform !== 'win32') args.push('-c', 'unix_socket_directories=');
    server = spawn(postgres, args, { windowsHide: true, stdio: ['ignore', io, io] });
    let failure;
    server.on('error', error => { failure = error; });
    const stop = async () => {
      if (server.exitCode !== null || server.signalCode !== null) return;
      await execute(pg_ctl, ['stop', '-D', data, '-m', 'fast', '-w', '-t', '15'], io);
    };
    try {
      for (let attempt = 0; attempt < 80; attempt++) {
        if (failure || server.exitCode !== null) throw failure ?? new Error('PostgreSQL child exited during startup.');
        if (await reachable(maintenance(url))) {
          await ensureDatabase(url);
          return { url: url.href, embedded: true, stop };
        }
        await delay(250);
      }
      throw new Error('Embedded PostgreSQL startup timed out.');
    } catch (error) {
      await stop().catch(() => {});
      throw error;
    }
  } finally { await rmdir(lock); }
}

export async function localDatabase(state, { configured, override, forceEmbedded = false, log = 'inherit' } = {}) {
  const value = override ?? configured;
  const legacy = typeof configured === 'string' && configured.startsWith('file:');
  if (override?.startsWith('file:')) throw new Error('Unset the SQLite DATABASE_URL environment override.');
  if (value && !value.startsWith('file:')) {
    const url = new URL(value);
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Expected a PostgreSQL connection string.');
    if (await reachable(url)) return { url: value, legacy, embedded: false, stop: async () => {} };
    const seen = await readFile(path.join(state.db, 'connection.json'), 'utf8').then(JSON.parse, () => null);
    const owned = loopback.has(url.hostname) && String(seen?.port) === url.port && seen?.password === url.password;
    if (owned) return { ...await startEmbedded(state, log), legacy };
    if (value !== defaultDatabase || override) throw new Error('Configured PostgreSQL is unavailable. The configured database was preserved.');
  }
  if (!forceEmbedded && await reachable(maintenance(defaultDatabase))) {
    await ensureDatabase(defaultDatabase);
    return { url: defaultDatabase, legacy, embedded: false, stop: async () => {} };
  }
  return { ...await startEmbedded(state, log), legacy };
}

export async function migrateLegacyEnv(file, source, databaseUrl, state, original = source) {
  if (!/^DATABASE_URL\s*=\s*['"]?file:/m.test(source)) return null;
  const folder = path.join(state.base, 'backups', state.namespace);
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const backup = path.join(folder, 'backend.env.' + Date.now() + '.' + randomBytes(4).toString('hex') + '.bak');
  await writeFile(backup, original, { flag: 'wx', mode: 0o600 });
  if (await readFile(file, 'utf8') !== source) throw new Error('backend/.env changed while opening the database. Restart to retry.');
  const after = source.replace(/^DATABASE_URL\s*=[^\r\n]*/m, 'DATABASE_URL=' + databaseUrl);
  await atomicWrite(file, after);
  return backup;
}
