import { developmentDatabase } from './development-database.mjs';
import { backend, nodeProcess, npmCli, runNode } from './school-packages.mjs';

const database = await developmentDatabase();
try {
  if (database.legacy) {
    await runNode(['scripts/database.mjs', 'migrate'], { cwd: backend, env: database.env });
    await database.migrateEnvironment();
  }
  const child = nodeProcess([npmCli(), 'run', 'dev:services'], { env: database.env });
  const stop = () => child.kill();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    process.exitCode = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', code => resolve(code ?? 0));
    });
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
} finally { await database.stop(); }
