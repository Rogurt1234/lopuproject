-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "origin" TEXT NOT NULL DEFAULT 'real',
ADD COLUMN     "reEmittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JobRun" ADD COLUMN     "trigger" TEXT NOT NULL DEFAULT 'manual';

-- AlterTable
ALTER TABLE "ApiCache" ADD COLUMN     "origin" TEXT NOT NULL DEFAULT 'real';

-- CreateTable
CREATE TABLE "FeedFetch" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'running',
    "createdCount" INTEGER NOT NULL DEFAULT 0,
    "upstreamNewestAt" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "FeedFetch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsFilter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsFilter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsRanking" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "fingerprint" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NewsRanking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FeedFetch_sourceId_startedAt_idx" ON "FeedFetch"("sourceId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "NewsFilter_userId_kind_value_key" ON "NewsFilter"("userId", "kind", "value");

-- CreateIndex
CREATE INDEX "NewsRanking_expiresAt_idx" ON "NewsRanking"("expiresAt");

-- AddForeignKey
ALTER TABLE "FeedFetch" ADD CONSTRAINT "FeedFetch_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "NewsSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewsFilter" ADD CONSTRAINT "NewsFilter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

