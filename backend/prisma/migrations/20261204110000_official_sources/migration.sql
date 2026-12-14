-- AlterTable
ALTER TABLE "NewsSource" ADD COLUMN     "official" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "FeedFetch_sourceId_status_finishedAt_idx" ON "FeedFetch"("sourceId", "status", "finishedAt");

