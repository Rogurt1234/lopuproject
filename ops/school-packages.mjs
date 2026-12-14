import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { spawn } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '..');
export const backend = path.join(root, 'backend');
export const frontend = path.join(root, 'frontend');

export function npmCli() {
  const adjacent = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const candidates = [process.env.npm_execpath, adjacent];
  if (process.platform !== 'win32')
    for (const dir of (process.env.PATH ?? '').split(path.delimiter))
      if (dir && existsSync(path.join(dir, 'npm'))) candidates.push(realpathSync(path.join(dir, 'npm')));
  const cli = candidates.find(value => value && value.endsWith('.js') && existsSync(value));
  if (!cli) throw new Error('npm is missing. Install Node.js from https://nodejs.org/en/download');
  return cli;
}

export function nodeProcess(args, { cwd = root, env = process.env, log = 'inherit' } = {}) {
  return spawn(process.execPath, args, { cwd, env, windowsHide: true, stdio: ['ignore', log, log] });
}

export function runNode(args, options) {
  const child = nodeProcess(args, options);
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(args[0] + ' exited with code ' + code)));
  });
}

export async function prepareSchool({ log = 'inherit', stamp } = {}) {
  if (!existsSync(path.join(frontend, 'package.json'))) throw new Error('The frontend is missing. Use the complete Hommik checkout.');
  const inputs = ['package.json', 'backend/package.json', 'frontend/package.json',
    'package-lock.json', 'backend/package-lock.json', 'frontend/package-lock.json',
    'backend/prisma/schema.prisma', 'packages/api-client/src/schema.generated.ts',
    'packages/api-client/src/operations.generated.ts', 'frontend/src/display/local/setup.generated.ts'];
  const hash = createHash('sha256');
  for (const file of inputs) hash.update(await readFile(path.join(root, file)));
  const version = hash.digest('hex');
  const ready = ['node_modules/pg', 'backend/node_modules/prisma', 'frontend/node_modules/vite',
    'frontend/node_modules/@hommik/api-client/dist/react.js', 'packages/api-client/dist/index.js'];
  if (stamp && ready.every(file => existsSync(path.join(root, file))) &&
      await readFile(stamp, 'utf8').then(saved => saved === version, () => false)) return;
  const npm = npmCli();
  const env = { ...process.env, DOTENV_CONFIG_PATH: '.hommik-school-unused-env' };
  const install = cwd =>
    runNode([npm, 'ci', '--include=dev', '--no-fund', '--no-audit'], { cwd, env, log });
  await install(root);
  await install(backend);
  for (let attempt = 0; ; attempt++) {
    try { await runNode(['scripts/database.mjs', 'generate'], { cwd: backend, env, log }); break; }
    catch (error) { if (attempt === 2) throw error; await delay(2500); }
  }
  await runNode([npm, 'run', 'client:build'], { env, log });
  await install(frontend);
  if (!existsSync(path.join(frontend, 'node_modules/@hommik/api-client/dist/react.js')))
    throw new Error('The frontend API client was not installed.');
  if (stamp) await writeFile(stamp, version);
}
