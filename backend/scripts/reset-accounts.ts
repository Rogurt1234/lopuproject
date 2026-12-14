import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { accountResetPlan, resetAllAccounts } from '../src/services/reset-accounts.js';

const args = new Set(process.argv.slice(2));
try {
  if ([...args].some((arg) => !['--execute', '--i-understand-production'].includes(arg)))
    throw new Error('Usage: tsx scripts/reset-accounts.ts [--execute] [--i-understand-production]');
  if (config.NODE_ENV === 'production' && !args.has('--i-understand-production'))
    throw new Error('Refusing production reset without --i-understand-production');
  console.log('ACCOUNT RESET: all accounts and personal descendants; shared content retained.');
  console.table(await accountResetPlan());
  console.log('Devices remain registered but are unpaired, cleared and generation-revoked.');
  if (!args.has('--execute')) console.log('Dry run. Back up and verify restore before --execute.');
  else console.log(JSON.stringify({ reset: 'complete', ...(await resetAllAccounts()) }, null, 2));
} finally {
  await db.$disconnect();
}
