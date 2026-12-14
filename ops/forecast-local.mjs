import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [interpreter, args, directory, port] = process.argv.slice(2);
const python = path.join(directory, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const stamp = path.join(directory, 'requirements.sha256');
const hash = createHash('sha256').update(await readFile('requirements.txt')).digest('hex');
const controller = new AbortController();
for (const name of ['SIGINT', 'SIGTERM']) process.on(name, () => controller.abort());
function run(command, options) {
  controller.signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(command, options, {
      signal: controller.signal, stdio: 'inherit', windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1' },
    });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error('Forecast Python exited with code ' + code)));
  });
}
if (!(await access(python).then(() => true, () => false)))
  await run(interpreter, [...JSON.parse(args), '-m', 'venv', directory]);
if ((await readFile(stamp, 'utf8').catch(() => null)) !== hash) {
  await run(python, ['-m', 'pip', 'install', '--disable-pip-version-check', '--require-hashes', '-r', 'requirements.txt']);
  await writeFile(stamp, hash);
}
await run(python, ['-m', 'uvicorn', 'src.app:app', '--host', '127.0.0.1', '--port', port]);
