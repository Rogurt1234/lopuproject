import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
export function connection(value) {
  const url = new URL(value ?? '');
  if (!['postgresql:', 'postgres:'].includes(url.protocol))
    throw new Error('A PostgreSQL connection URL is required');
  return {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: url.searchParams.get('sslmode') ?? 'prefer',
    PGCONNECT_TIMEOUT: '10',
    PGCLIENTENCODING: 'UTF8',
  };
}
export function pgTool(name, args, env, input) {
  return new Promise((resolve, reject) => {
    let output = '';
    const executable = process.env.PG_BIN
        ? path.join(process.env.PG_BIN, name + (process.platform === 'win32' ? '.exe' : ''))
        : name,
      child = spawn(executable, args, {
        env,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error(name + ' timed out'));
    }, 30 * 60000);
    child.stdout.on('data', (chunk) => {
      if (output.length < 65536) output += chunk.toString();
    });
    child.stderr.resume();
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
    child.once('error', () => {
      clearTimeout(timeout);
      reject(new Error(name + ' could not start; install PostgreSQL client tools or set PG_BIN'));
    });
    child.once('close', (code) => {
      clearTimeout(timeout);
      if (code === 0) resolve(output.trim());
      else reject(new Error(name + ' failed (exit ' + code + '); inspect PostgreSQL server logs'));
    });
  });
}
export async function checksum(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
