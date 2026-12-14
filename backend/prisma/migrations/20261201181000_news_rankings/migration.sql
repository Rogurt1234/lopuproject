ALTER TABLE "NewsRanking" ADD COLUMN "request" JSONB NOT NULL DEFAULT '{}';
CREATE INDEX "NewsRanking_fingerprint_expiresAt_createdAt_idx" ON "NewsRanking"("fingerprint", "expiresAt", "createdAt");
CREATE INDEX "Article_sourceId_category_publishedAt_id_idx" ON "Article"("sourceId", "category", "publishedAt", "id");
