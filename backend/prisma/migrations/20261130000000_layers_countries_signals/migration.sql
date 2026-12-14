-- AlterTable
ALTER TABLE "StreamMessage" ADD COLUMN     "recipientUserId" TEXT;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "data" JSONB,
ADD COLUMN     "ruleId" TEXT,
ADD COLUMN     "severity" INTEGER;

-- CreateTable
CREATE TABLE "GeoEvent" (
    "id" TEXT NOT NULL,
    "layer" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "geometry" JSONB NOT NULL,
    "properties" JSONB NOT NULL,
    "severity" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "source" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "minLat" DOUBLE PRECISION NOT NULL,
    "maxLat" DOUBLE PRECISION NOT NULL,
    "minLon" DOUBLE PRECISION NOT NULL,
    "maxLon" DOUBLE PRECISION NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "GeoEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeoEventCountry" (
    "eventId" TEXT NOT NULL,
    "iso2" TEXT NOT NULL,

    CONSTRAINT "GeoEventCountry_pkey" PRIMARY KEY ("eventId","iso2")
);

-- CreateTable
CREATE TABLE "DataSourceState" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "attribution" TEXT NOT NULL,
    "licenseUrl" TEXT NOT NULL,
    "configured" BOOLEAN NOT NULL DEFAULT true,
    "available" BOOLEAN NOT NULL DEFAULT false,
    "lastAttemptAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lastError" TEXT,
    "nextRequestAt" TIMESTAMP(3),
    "requestDay" TEXT,
    "requestCount" INTEGER NOT NULL DEFAULT 0,
    "stats" JSONB,

    CONSTRAINT "DataSourceState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GdeltReport" (
    "id" TEXT NOT NULL,
    "iso2" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "rootCode" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GdeltReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AisVessel" (
    "mmsi" TEXT NOT NULL,
    "name" TEXT,
    "shipType" INTEGER,
    "lat" DOUBLE PRECISION,
    "lon" DOUBLE PRECISION,
    "speedKnots" DOUBLE PRECISION,
    "course" DOUBLE PRECISION,
    "positionAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "AisVessel_pkey" PRIMARY KEY ("mmsi")
);

-- CreateTable
CREATE TABLE "ShipPresence" (
    "mmsi" TEXT NOT NULL,
    "hour" TIMESTAMP(3) NOT NULL,
    "shipType" INTEGER,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "ShipPresence_pkey" PRIMARY KEY ("mmsi","hour")
);

-- CreateTable
CREATE TABLE "AlertRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "params" JSONB NOT NULL,
    "minSeverity" INTEGER NOT NULL DEFAULT 50,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastEvaluatedAt" TIMESTAMP(3),

    CONSTRAINT "AlertRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertRuleMatch" (
    "ruleId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL,
    "severity" INTEGER NOT NULL,
    "lastNotifiedAt" TIMESTAMP(3),

    CONSTRAINT "AlertRuleMatch_pkey" PRIMARY KEY ("ruleId","key")
);

-- CreateIndex
CREATE INDEX "GeoEvent_layer_startedAt_idx" ON "GeoEvent"("layer", "startedAt");

-- CreateIndex
CREATE INDEX "GeoEvent_layer_lat_lon_idx" ON "GeoEvent"("layer", "lat", "lon");

-- CreateIndex
CREATE INDEX "GeoEvent_layer_minLon_maxLon_minLat_maxLat_idx" ON "GeoEvent"("layer", "minLon", "maxLon", "minLat", "maxLat");

-- CreateIndex
CREATE INDEX "GeoEvent_expiresAt_idx" ON "GeoEvent"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "GeoEvent_layer_externalId_key" ON "GeoEvent"("layer", "externalId");

-- CreateIndex
CREATE INDEX "GeoEventCountry_iso2_eventId_idx" ON "GeoEventCountry"("iso2", "eventId");

-- CreateIndex
CREATE INDEX "GdeltReport_day_iso2_idx" ON "GdeltReport"("day", "iso2");

-- CreateIndex
CREATE INDEX "AisVessel_positionAt_idx" ON "AisVessel"("positionAt");

-- CreateIndex
CREATE INDEX "ShipPresence_lastSeenAt_idx" ON "ShipPresence"("lastSeenAt");

-- CreateIndex
CREATE INDEX "AlertRule_userId_createdAt_idx" ON "AlertRule"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AlertRule_enabled_idx" ON "AlertRule"("enabled");

-- CreateIndex
CREATE INDEX "StreamMessage_recipientUserId_id_idx" ON "StreamMessage"("recipientUserId", "id");

-- AddForeignKey
ALTER TABLE "StreamMessage" ADD CONSTRAINT "StreamMessage_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AlertRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeoEventCountry" ADD CONSTRAINT "GeoEventCountry_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "GeoEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeoEventCountry" ADD CONSTRAINT "GeoEventCountry_iso2_fkey" FOREIGN KEY ("iso2") REFERENCES "GazetteerCountry"("iso2") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertRule" ADD CONSTRAINT "AlertRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertRuleMatch" ADD CONSTRAINT "AlertRuleMatch_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AlertRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;
