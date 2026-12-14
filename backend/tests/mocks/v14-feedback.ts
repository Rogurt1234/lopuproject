import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import raw from './data/v14-feedback.json' with { type: 'json' };
import { articleContentHash } from '../../src/services/feedback/examples.js';

export async function loadFeedbackFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Feedback fixtures require explicit non-production mock mode.');
  const owner = await db.user.findUniqueOrThrow({ where: { email: 'maps@hommik.example' } }),
    device = await db.device.findUniqueOrThrow({ where: { id: 'fixture-wall-display' } }),
    article = await db.article.findUniqueOrThrow({
      where: { id: raw.input.itemId },
      include: { source: true },
    });
  for (const sample of [raw.submission.feedback, raw.deviceSubmission.feedback]) {
    const { id, createdAt, updatedAt, ...data } = sample;
    await db.feedbackReport.upsert({
      where: { id },
      create: {
        id,
        ...data,
        reporterUserId: owner.id,
        ...(sample.reporterKind === 'device'
          ? { reporterDeviceId: device.id, generation: device.generation }
          : {}),
        createdAt: new Date(createdAt),
        updatedAt: new Date(updatedAt),
      },
      update: {},
    });
  }
  await db.classifierExample.upsert({
    where: { feedbackId: raw.submission.feedback.id },
    create: {
      id: raw.labelled.example.id,
      feedbackId: raw.submission.feedback.id,
      articleId: article.id,
      origin: 'fixture',
      kind: 'category',
      category: 'science',
      language: article.source.language,
      title: article.title,
      summary: article.summary,
      contentHash: articleContentHash(article.source.language, article.title, article.summary),
    },
    update: {},
  });
  await db.feedbackReport.update({
    where: { id: raw.submission.feedback.id },
    data: { status: 'reviewed' },
  });
}
