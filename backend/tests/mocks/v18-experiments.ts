import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import raw from './data/v18-experiments.json' with { type: 'json' };
export async function loadExperimentFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Experiment fixtures require explicit non-production mock mode.');
  const { id, status, revision } = raw.patched.experiment;
  await db.experiment.upsert({
    where: { id },
    create: {
      ...raw.input,
      id,
      status,
      revision,
      origin: 'fixture',
      salt: 'fixture-experiment-only',
      startsAt: new Date(raw.input.startsAt),
      endsAt: new Date(raw.input.endsAt),
    },
    update: {},
  });
}
