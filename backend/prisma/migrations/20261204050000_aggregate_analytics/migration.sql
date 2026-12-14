-- CreateTable
CREATE TABLE "AnalyticsConsent" (
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalyticsConsent_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "AnalyticsCounter" (
    "origin" TEXT NOT NULL DEFAULT 'real',
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "scene" TEXT NOT NULL DEFAULT '',
    "count" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "AnalyticsCounter_pkey" PRIMARY KEY ("origin","day","kind","feature","scene")
);

-- CreateTable
CREATE TABLE "AnalyticsBatch" (
    "origin" TEXT NOT NULL DEFAULT 'real',
    "key" TEXT NOT NULL,
    "countsHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalyticsBatch_pkey" PRIMARY KEY ("origin","key")
);

-- CreateIndex
CREATE INDEX "AnalyticsCounter_day_idx" ON "AnalyticsCounter"("day");

-- CreateIndex
CREATE INDEX "AnalyticsBatch_expiresAt_idx" ON "AnalyticsBatch"("expiresAt");

-- AddForeignKey
ALTER TABLE "AnalyticsConsent" ADD CONSTRAINT "AnalyticsConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

