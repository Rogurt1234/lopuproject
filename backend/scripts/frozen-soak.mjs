import { spawn, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const backend = process.cwd(),
  repository = path.resolve(backend, '..');
const git = (args) => {
  const result = spawnSync('git', ['-C', repository, ...args], {
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status !== 0)
    throw new Error(
      'Git source snapshot failed. Commit backend/device code before starting the soak.',
    );
  return result.stdout;
};
git([
  'diff',
  '--quiet',
  'HEAD',
  '--',
  'backend/src',
  'backend/scripts',
  'backend/tests',
  'backend/prisma',
  'backend/package.json',
  'backend/package-lock.json',
  'device',
]);
const commit = git(['rev-parse', 'HEAD']).trim(),
  folder = await mkdtemp(path.join(backend, '.verification-tools/frozen-soak-'));
const files = git(['ls-files', '-z', '--', 'backend', 'device']).split('\0').filter(Boolean);
for (const name of files) {
  const target = path.resolve(folder, name);
  if (!target.startsWith(folder + path.sep)) throw new Error('Snapshot path escaped its directory');
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(path.join(repository, name), target);
}
await symlink(
  path.join(backend, 'node_modules'),
  path.join(folder, 'backend/node_modules'),
  process.platform === 'win32' ? 'junction' : 'dir',
);
const args = process.argv.slice(2),
  outputArgument = args.find((arg) => arg.startsWith('--output=')),
  output = path.resolve(outputArgument?.slice(9) ?? 'verification/soak-v10.json');
const safeEnvironment = Object.fromEntries(
  Object.entries(process.env).filter(([key]) =>
    [
      'PATH',
      'SYSTEMROOT',
      'WINDIR',
      'TEMP',
      'TMP',
      'HOME',
      'USERPROFILE',
      'LOCALAPPDATA',
      'APPDATA',
      'PROGRAMFILES',
      'PROGRAMFILES(X86)',
      'COMSPEC',
      'LANG',
      'LC_ALL',
      'TZ',
    ].includes(key.toUpperCase()),
  ),
);
const manifest = {
  commit,
  createdAt: new Date().toISOString(),
  files: files.length,
  snapshot: folder,
  externalCredentialsCopied: false,
};
await writeFile(path.join(folder, 'snapshot.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ frozenCommit: commit, snapshot: folder, output }));
const child = spawn(
  process.execPath,
  ['scripts/soak.mjs', ...args.filter((arg) => !arg.startsWith('--output=')), '--output=' + output],
  {
    cwd: path.join(folder, 'backend'),
    windowsHide: true,
    stdio: 'inherit',
    env: { ...safeEnvironment, SOAK_FROZEN_COMMIT: commit, SOAK_SNAPSHOT: folder },
  },
);
child.once('error', () => {
  process.exitCode = 1;
});
child.once('exit', (code) => {
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
