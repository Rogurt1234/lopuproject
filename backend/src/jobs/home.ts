import cron from 'node-cron';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { monitoredJob } from '../services/monitoring.js';
import { refreshHomeConnections, runHomeActions } from '../services/home-runtime.js';
import { planAutomations, executeAutomations } from '../services/automation-runtime.js';
export async function homeRetention() {
  const ago = (days: number) => new Date(Date.now() - days * 86400000);
  await databaseWrite(() =>
    db.$transaction([
      db.homeAction.deleteMany({
        where: { kind: 'refresh', finishedAt: { lt: new Date(Date.now() - 3600000) } },
      }),
      db.homeAction.deleteMany({ where: { createdAt: { lt: ago(90) } } }),
      db.automationAction.deleteMany({ where: { plannedAt: { lt: ago(90) } } }),
      db.automationPlan.deleteMany({ where: { date: { lt: ago(7).toISOString().slice(0, 10) } } }),
      db.automationEnergyDay.deleteMany({
        where: { date: { lt: ago(90).toISOString().slice(0, 10) } },
      }),
      db.automationRuntimeDay.deleteMany({
        where: { date: { lt: ago(90).toISOString().slice(0, 10) } },
      }),
    ]),
  );
}
export function startHomeJobs() {
  if (!config.JOBS_ENABLED) return () => {};
  const report = async (name: string, work: () => Promise<unknown>) => {
    try {
      await monitoredJob(name, work, 'cron');
    } catch (error) {
      logger.error({ job: name, err: error }, 'Home job failed');
    }
  };
  const tasks = [
    cron.schedule(
      '*/5 * * * * *',
      () =>
        report('home-actions', async () => {
          await executeAutomations();
          await runHomeActions();
        }),
      { noOverlap: true },
    ),
    cron.schedule('*/30 * * * * *', () => report('home-refresh', refreshHomeConnections), {
      noOverlap: true,
    }),
    cron.schedule('* * * * *', () => report('automation-plans', planAutomations), {
      noOverlap: true,
    }),
    cron.schedule('25 3 * * *', () => report('home-retention', homeRetention), { noOverlap: true }),
  ];
  return () => {
    for (const task of tasks) void task.stop();
  };
}
