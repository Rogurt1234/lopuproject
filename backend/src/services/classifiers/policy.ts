import { evaluateFeature, assertFeatureRule } from '../flags/index.js';
export async function classifierPolicy() {
  const decisions = await Promise.all(
    ['data.news', 'data.classifier-learning'].map((key) => evaluateFeature(key, {})),
  );
  const unavailable = decisions.some((row) => row.decision.reason === 'FLAGS_UNAVAILABLE');
  return {
    enabled: !unavailable && decisions.every((row) => row.decision.available),
    reason: unavailable
      ? ('FLAGS_UNAVAILABLE' as const)
      : decisions.some((row) => !row.decision.available)
        ? ('FEATURE_DISABLED' as const)
        : null,
  };
}
export async function assertClassifierEnabled() {
  await assertFeatureRule('data.news', {});
  await assertFeatureRule('data.classifier-learning', {});
}
