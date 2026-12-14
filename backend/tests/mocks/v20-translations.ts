import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import fixture from './data/v20-translations.json' with { type: 'json' };
import { translationCache } from '../../src/api/translation-types.js';
import { translationKey, translationPolicy } from '../../src/services/translations/policy.js';
export async function loadTranslationFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Translation fixtures require explicit non-production mock mode.');
  const policy = await translationPolicy();
  for (const sample of [fixture.single, fixture.english]) {
    const sourceId = 'fixture-translation-source-' + sample.original.language;
    await db.newsSource.upsert({
      where: { id: sourceId },
      create: {
        id: sourceId,
        name: 'Translation development fixture',
        feedUrl: 'https://example.invalid/' + sourceId + '.xml',
        language: sample.original.language,
        active: false,
      },
      update: {},
    });
    const value = {
      sourceId,
      guid: sample.articleId,
      title: sample.original.title,
      summary: sample.original.summary,
      url: 'https://example.invalid/' + sample.articleId,
      origin: 'fixture',
      publishedAt: new Date(),
      fetchedAt: new Date(),
    };
    const row = await db.article.upsert({
      where: { id: sample.articleId },
      create: { id: sample.articleId, ...value },
      update: value,
      include: { source: true },
    });
    const now = new Date(),
      payload = translationCache.parse({ ...sample.translation, generatedAt: now.toISOString() }),
      key = translationKey(row, sample.targetLanguage, policy);
    const data = {
      payload,
      origin: 'fixture',
      fetchedAt: now,
      expiresAt: new Date(+now + 30 * 86400000),
    };
    await db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
  }
}
