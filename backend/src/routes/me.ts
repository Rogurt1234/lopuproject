import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { requireUser } from '../middleware/auth.js';
import { preferencesPatchSchema } from '../api/preferences-types.js';
import { getPreferences, updatePreferences } from '../services/preferences.js';
import { serializeArticle } from '../services/news.js';
import { AppError } from '../lib/errors.js';
import { visibleArticleWhere } from '../services/admin/curation.js';
import { getHistoryPage, finishHistoryPage } from '../api/conventions/histories.js';
import { activityQuerySchema } from '../api/activity-types.js';
import { accountActivity } from '../services/activity.js';

export const meRouter = Router({ caseSensitive: true });
meRouter.use(requireUser);
meRouter.get('/activity', async (req, res) => {
  const query = activityQuerySchema.parse(req.query);
  res.set('Cache-Control', 'private, no-store');
  res.json(await accountActivity(req, res, query));
});
meRouter.get('/preferences', async (req, res) => {
  z.object({}).strict().parse(req.query);
  res.json(await getPreferences(req.user!.id));
});
meRouter.put('/preferences', async (req, res) => {
  const patch = preferencesPatchSchema.parse(req.body);
  res.json(await updatePreferences(req.user!.id, patch));
});
meRouter.get('/saved', async (req, res) => {
  z.object({}).strict().parse(req.query);
  const page = getHistoryPage('GET /me/saved'),
    after = page?.after;
  const rows = await db.savedArticle.findMany({
    where: {
      userId: req.user!.id,
      article: visibleArticleWhere(),
      ...(after
        ? {
            OR: [
              { savedAt: { lt: after.time } },
              { savedAt: after.time, articleId: { lt: after.id } },
            ],
          }
        : {}),
    },
    orderBy: page ? [{ savedAt: 'desc' }, { articleId: 'desc' }] : { savedAt: 'desc' },
    ...(page ? { take: page.pageSize + 1 } : {}),
    include: {
      article: {
        include: {
          source: true,
          saved: { where: { userId: req.user!.id }, select: { userId: true } },
        },
      },
    },
  });
  res.json({
    items: finishHistoryPage(page, rows, (row) => ({ time: row.savedAt, id: row.articleId })).map(
      (row) => serializeArticle(row.article),
    ),
  });
});
meRouter.post('/saved', async (req, res) => {
  const { articleId } = z
    .object({ articleId: z.string().min(1).max(100) })
    .strict()
    .parse(req.body);
  if (!(await db.article.findUnique({ where: { id: articleId } })))
    throw new AppError(404, 'ARTICLE_NOT_FOUND', 'Article not found.');
  const userId = req.user!.id;
  await db.savedArticle.upsert({
    where: { userId_articleId: { userId, articleId } },
    create: { userId, articleId },
    update: {},
  });
  res.status(201).end();
});
meRouter.delete('/saved/:articleId', async (req, res) => {
  const { articleId } = z.object({ articleId: z.string().min(1).max(100) }).parse(req.params);
  await db.savedArticle.deleteMany({ where: { userId: req.user!.id, articleId } });
  res.sendStatus(204);
});
