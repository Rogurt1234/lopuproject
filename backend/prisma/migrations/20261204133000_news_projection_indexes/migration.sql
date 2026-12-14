CREATE INDEX "Article_storyId_origin_publishedAt_id_idx" ON "Article"("storyId", "origin", "publishedAt", "id");
CREATE INDEX "Article_origin_fetchedAt_idx" ON "Article"("origin", "fetchedAt");
