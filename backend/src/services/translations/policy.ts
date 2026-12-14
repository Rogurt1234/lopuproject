import { createHash } from 'node:crypto';
import type { Article, NewsSource } from '@prisma/client';
import { config } from '../../config.js';
import { evaluateFeature, assertFeatureRule } from '../flags/index.js';
import type { FeatureSubject } from '../../api/feature-types.js';
export const translationOrigin = () => 'real';
export const translationNotice = {
  et: 'Masintõlge võib eksida. Algtekst on alati alles.',
  en: 'Machine translation can contain mistakes. The original text is always retained.',
};
export const credits = {
  tartunlp: { name: 'TartuNLP, University of Tartu', url: 'https://tartunlp.ai/' },
  argos: { name: 'Argos Translate', url: 'https://www.argosopentech.com/argos-translate/' },
};
export type TranslationRow = Article & { source: NewsSource };
export function originalText(row: TranslationRow) {
  const language = row.source.language.trim().toLowerCase();
  return {
    title: row.title.slice(0, 500),
    summary: row.summary.slice(0, 1500),
    language:
      /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(language) && language.length <= 20 ? language : null,
  };
}
export function sourceLanguage(row: TranslationRow) {
  const language = originalText(row).language?.split('-')[0];
  return language === 'en' || language === 'et' ? language : null;
}
export async function translationPolicy(subject?: FeatureSubject) {
  await assertFeatureRule('data.news', subject);
  const [root, tartu, argos] = await Promise.all(
      [
        'data.translations',
        'integration.tartunlp-translation',
        'integration.argos-translation',
      ].map((key) => evaluateFeature(key, subject)),
    ),
    enabled = root!.decision.enabled && root!.decision.available,
    reason = enabled
      ? null
      : root!.decision.reason === 'FLAGS_UNAVAILABLE'
        ? ('FLAGS_UNAVAILABLE' as const)
        : ('FEATURE_DISABLED' as const),
    tartunlp = tartu!.decision.enabled && tartu!.decision.available,
    local = argos!.decision.enabled && argos!.decision.available,
    fingerprint = createHash('sha256')
      .update(JSON.stringify([tartunlp, local, config.TRANSLATION_LOCAL_URL]))
      .digest('hex')
      .slice(0, 16);
  const noProvider =
    tartu!.decision.reason === 'FLAGS_UNAVAILABLE' || argos!.decision.reason === 'FLAGS_UNAVAILABLE'
      ? ('FLAGS_UNAVAILABLE' as const)
      : !tartu!.decision.enabled || !argos!.decision.enabled
        ? ('FEATURE_DISABLED' as const)
        : ('NOT_CONFIGURED' as const);
  return { enabled, reason, tartunlp, argos: local, fingerprint, noProvider };
}
export type TranslationPolicy = Awaited<ReturnType<typeof translationPolicy>>;
export function translationKey(row: TranslationRow, language: string, policy: TranslationPolicy) {
  const hash = createHash('sha256')
    .update(JSON.stringify(originalText(row)))
    .digest('hex');
  return (
    'translation:v20:' +
    translationOrigin() +
    ':' +
    row.id +
    ':' +
    language +
    ':' +
    policy.fingerprint +
    ':' +
    hash
  );
}
