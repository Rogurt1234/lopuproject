import { readFile } from 'node:fs/promises';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import sample from './data/v21-narration.json' with { type: 'json' };
import { narrationCache } from '../../src/api/narration-types.js';
import { narrationKey } from '../../src/services/narration/policy.js';
import { articleSpeechHash } from '../../src/services/narration/scripts.js';
import { writeSpeechFile } from '../../src/services/narration/store.js';
export async function loadNarrationFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Narration fixtures require explicit non-production mock mode.');
  const storyId = sample.event.contextId,
    sourceId = 'fixture-narration-source',
    articleId = sample.event.segments[0]!.articleIds[0]!;
  await db.newsSource.upsert({
    where: { id: sourceId },
    create: {
      id: sourceId,
      name: 'Development narration example',
      feedUrl: 'https://example.invalid/narration.xml',
      language: 'et',
      active: false,
    },
    update: {},
  });
  await db.story.upsert({
    where: { id: storyId },
    create: { id: storyId, title: sample.event.text },
    update: {},
  });
  const now = new Date(),
    article = await db.article.upsert({
      where: { id: articleId },
      create: {
        id: articleId,
        sourceId,
        storyId,
        guid: articleId,
        url: 'https://example.invalid/narration',
        title: sample.event.text,
        summary: '',
        publishedAt: now,
        origin: 'fixture',
      },
      update: {},
      include: { source: true },
    });
  await db.worldEvent.upsert({
    where: { id: storyId },
    create: {
      id: storyId,
      storyId,
      title: sample.event.text,
      category: 'climate',
      importance: 20,
      isBreaking: false,
      location: { name: 'Tallinn', lat: 59.437, lon: 24.7536 },
      countries: [{ iso2: 'EE', confidence: 1 }],
      articleIds: [articleId],
      outletCount: 2,
      startedAt: now,
      signature: 'fixture-narration-example',
    },
    update: {},
  });
  const audio = { ...sample.event.audio, expiresAt: new Date(+now + 14 * 86400000).toISOString() },
    value = narrationCache.parse({
      origin: 'fixture',
      script: {
        kind: 'event',
        contextId: storyId,
        language: 'et',
        text: sample.event.text,
        segments: sample.event.segments,
        snapshots: [{ id: articleId, hash: articleSpeechHash(article) }],
        updatedAt: now.toISOString(),
        stale: false,
      },
      state: 'ready',
      audio,
      generatedAt: now.toISOString(),
      reason: null,
      retryAt: now.toISOString(),
    }),
    key = narrationKey(audio.id);
  await writeSpeechFile(
    audio.id,
    await readFile(new URL('./data/audio/v21-example.wav', import.meta.url)),
  );
  const data = {
    payload: value,
    origin: 'fixture',
    fetchedAt: now,
    expiresAt: new Date(audio.expiresAt),
  };
  await db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
}
