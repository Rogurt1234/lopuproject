-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "countries" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "geoVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "location" JSONB;

-- AlterTable
ALTER TABLE "NewsSource" ADD COLUMN     "countryIso2" TEXT;

-- CreateTable
CREATE TABLE "GazetteerCountry" (
    "iso2" TEXT NOT NULL,
    "iso3" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameEt" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "capital" TEXT,
    "aliases" JSONB NOT NULL,
    "demonymsEn" JSONB NOT NULL,
    "demonymsEt" JSONB NOT NULL,

    CONSTRAINT "GazetteerCountry_pkey" PRIMARY KEY ("iso2")
);

-- CreateTable
CREATE TABLE "GazetteerCity" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEt" TEXT NOT NULL,
    "countryIso2" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "population" INTEGER NOT NULL,
    "isCapital" BOOLEAN NOT NULL DEFAULT false,
    "aliases" JSONB NOT NULL,

    CONSTRAINT "GazetteerCity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorldEvent" (
    "id" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "importance" INTEGER NOT NULL,
    "isBreaking" BOOLEAN NOT NULL,
    "location" JSONB NOT NULL,
    "countries" JSONB NOT NULL,
    "articleIds" JSONB NOT NULL,
    "outletCount" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "signature" TEXT NOT NULL,

    CONSTRAINT "WorldEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventOutlet" (
    "storyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "countryIso2" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventOutlet_pkey" PRIMARY KEY ("storyId","outletId")
);

-- CreateTable
CREATE TABLE "StreamMessage" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "symbol" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "StreamMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketCandle" (
    "symbol" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "time" TIMESTAMP(3) NOT NULL,
    "open" DOUBLE PRECISION NOT NULL,
    "high" DOUBLE PRECISION NOT NULL,
    "low" DOUBLE PRECISION NOT NULL,
    "close" DOUBLE PRECISION NOT NULL,
    "volume" DOUBLE PRECISION,
    "currency" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "MarketCandle_pkey" PRIMARY KEY ("symbol","interval","time")
);

-- CreateIndex
CREATE INDEX "GazetteerCity_countryIso2_idx" ON "GazetteerCity"("countryIso2");

-- CreateIndex
CREATE UNIQUE INDEX "WorldEvent_storyId_key" ON "WorldEvent"("storyId");

-- CreateIndex
CREATE INDEX "WorldEvent_updatedAt_importance_idx" ON "WorldEvent"("updatedAt", "importance");

-- CreateIndex
CREATE INDEX "EventOutlet_firstSeenAt_idx" ON "EventOutlet"("firstSeenAt");

-- CreateIndex
CREATE INDEX "StreamMessage_createdAt_idx" ON "StreamMessage"("createdAt");

-- CreateIndex
CREATE INDEX "StreamMessage_symbol_id_idx" ON "StreamMessage"("symbol", "id");

-- AddForeignKey
ALTER TABLE "GazetteerCity" ADD CONSTRAINT "GazetteerCity_countryIso2_fkey" FOREIGN KEY ("countryIso2") REFERENCES "GazetteerCountry"("iso2") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorldEvent" ADD CONSTRAINT "WorldEvent_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventOutlet" ADD CONSTRAINT "EventOutlet_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story"("id") ON DELETE CASCADE ON UPDATE CASCADE;
