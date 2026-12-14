import { config } from '../../src/config.js';
import { db } from '../../src/db/client.js';
import fixture from './data/v25-classifiers.json' with { type: 'json' };
import { classifierEvaluation, classifierStatus } from '../../src/api/classifier-types.js';
export async function loadClassifierFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Classifier fixtures require explicit non-production mock mode.');
  const {
      id,
      kind,
      mode,
      status,
      decision,
      createdAt,
      corpusHash,
      modelVersion,
      decisionText: _text,
      ...metrics
    } = classifierEvaluation.parse(fixture.evaluation),
    data = {
      origin: 'fixture',
      kind,
      mode,
      status,
      decision,
      createdAt: new Date(createdAt),
      corpusHash,
      metrics: { ...metrics, modelVersion },
    };
  await db.classifierEvaluation.upsert({ where: { id }, create: { id, ...data }, update: data });
  const {
      enabled: _enabled,
      available: _available,
      reason: _reason,
      reasonText: _reasonText,
      updatedAt: _updated,
      stale: _stale,
      ...value
    } = classifierStatus.parse(fixture.status),
    now = new Date(),
    key = 'classifiers:v25:fixture:status',
    cached = {
      origin: 'fixture',
      payload: { origin: 'fixture', value },
      fetchedAt: now,
      expiresAt: new Date(+now + 60000),
    };
  await db.apiCache.upsert({ where: { key }, create: { key, ...cached }, update: cached });
}
