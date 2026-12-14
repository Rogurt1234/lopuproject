import 'dotenv/config';
import { readFile, stat, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { evaluateRanking } from '../src/services/ranking-evaluation/evaluate.js';
const options = z
  .object({
    input: z.string().min(1).optional(),
    out: z.string().min(1),
    real: z.boolean(),
    allowFixtures: z.boolean(),
  })
  .strict();
const values: Record<string, unknown> = { real: false, allowFixtures: false };
for (const arg of process.argv.slice(2)) {
  if (arg === '--real') values.real = true;
  else if (arg === '--allow-fixtures') values.allowFixtures = true;
  else if (arg.startsWith('--input=')) values.input = arg.slice(8);
  else if (arg.startsWith('--out=')) values.out = arg.slice(6);
  else throw new Error('Unknown ranking evaluation argument.');
}
const args = options.parse(values);
if (args.real === Boolean(args.input) || (args.real && args.allowFixtures))
  throw new Error('Choose --real or --input=FILE; --allow-fixtures is input-only.');
let disconnect: (() => Promise<void>) | undefined;
try {
  let result;
  if (args.real) {
    const { db } = await import('../src/db/client.js');
    disconnect = () => db.$disconnect();
    result = await (
      await import('../src/services/ranking-evaluation/real.js')
    ).evaluateCurrentNews();
  } else {
    const file = args.input!;
    if ((await stat(file)).size > 16 * 1024 * 1024)
      throw new Error('Evaluation input exceeds16MiB.');
    result = evaluateRanking(JSON.parse(await readFile(file, 'utf8')) as unknown);
    if (result.origin === 'fixture' && !args.allowFixtures)
      throw new Error('Fixture evaluation requires --allow-fixtures.');
  }
  await mkdir(path.dirname(path.resolve(args.out)), { recursive: true });
  await writeFile(args.out, JSON.stringify(result, null, 2) + '\n');
  console.table(
    result.policies.map((row) => ({
      policy: row.id,
      outletDiversity: row.metrics.outletDiversity?.toFixed(3) ?? null,
      maxOutletTop20: row.metrics.maxOutletTop20.toFixed(2),
      meanAgeHours: row.metrics.meanAgeHours?.toFixed(2) ?? null,
      matchedSlates: row.replay.matchedCases,
      CTR: row.replay.clickThroughRate,
    })),
  );
  console.log(
    JSON.stringify({
      report: args.out,
      origin: result.origin,
      excluded: result.excluded,
      engagement: result.engagement,
      limitations: result.limitations,
    }),
  );
} finally {
  await disconnect?.();
}
