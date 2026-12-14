-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'world',
ADD COLUMN     "normalizedTitle" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "normalizedUrl" TEXT,
ADD COLUMN     "region" TEXT NOT NULL DEFAULT 'ee',
ADD COLUMN     "storyId" TEXT;

-- AlterTable
ALTER TABLE "NewsSource" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'world',
ADD COLUMN     "region" TEXT NOT NULL DEFAULT 'ee';

-- CreateTable
CREATE TABLE "Instrument" (
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "exchange" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'stock',
    "providerSymbol" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Instrument_pkey" PRIMARY KEY ("symbol")
);

-- CreateTable
CREATE TABLE "PriceHistory" (
    "symbol" TEXT NOT NULL,
    "time" TIMESTAMP(3) NOT NULL,
    "interval" TEXT NOT NULL,
    "open" DOUBLE PRECISION NOT NULL,
    "high" DOUBLE PRECISION NOT NULL,
    "low" DOUBLE PRECISION NOT NULL,
    "close" DOUBLE PRECISION NOT NULL,
    "volume" DOUBLE PRECISION,

    CONSTRAINT "PriceHistory_pkey" PRIMARY KEY ("symbol","interval","time")
);

-- CreateIndex
CREATE INDEX "PriceHistory_symbol_time_idx" ON "PriceHistory"("symbol", "time");

-- CreateIndex
CREATE UNIQUE INDEX "Article_normalizedUrl_key" ON "Article"("normalizedUrl");

-- CreateIndex
CREATE INDEX "Article_sourceId_normalizedTitle_idx" ON "Article"("sourceId", "normalizedTitle");

-- CreateIndex
CREATE INDEX "Article_region_category_publishedAt_idx" ON "Article"("region", "category", "publishedAt");

