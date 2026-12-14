-- CreateTable
CREATE TABLE "ForecastObservation" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "pointId" TEXT NOT NULL DEFAULT '',
    "validAt" TIMESTAMP(3) NOT NULL,
    "to" TIMESTAMP(3) NOT NULL,
    "issuedAt" TIMESTAMP(3),
    "availableAt" TIMESTAMP(3) NOT NULL,
    "provenance" TEXT NOT NULL,
    "values" JSONB NOT NULL,
    "ingestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "ForecastObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForecastSource" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "configured" BOOLEAN NOT NULL DEFAULT true,
    "available" BOOLEAN NOT NULL DEFAULT false,
    "lastAttemptAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lastError" TEXT,
    "attribution" TEXT NOT NULL,
    "licenseUrl" TEXT NOT NULL,
    "gaps" JSONB NOT NULL,

    CONSTRAINT "ForecastSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForecastCheckpoint" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "from" TIMESTAMP(3) NOT NULL,
    "to" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rows" INTEGER NOT NULL,

    CONSTRAINT "ForecastCheckpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForecastRun" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "error" TEXT,
    "details" JSONB,

    CONSTRAINT "ForecastRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForecastModel" (
    "version" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'candidate',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trainedThrough" TIMESTAMP(3),
    "reason" TEXT,
    "artifactHash" TEXT NOT NULL,
    "report" JSONB NOT NULL,
    "horizons" JSONB NOT NULL,

    CONSTRAINT "ForecastModel_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "ForecastSnapshot" (
    "id" TEXT NOT NULL,
    "modelVersion" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "payload" JSONB NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "ForecastSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForecastSettings" (
    "userId" TEXT NOT NULL,
    "notifyChanges" BOOLEAN NOT NULL DEFAULT false,
    "minChangeCentsKwh" DOUBLE PRECISION NOT NULL DEFAULT 2,
    "minChangePercent" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ForecastSettings_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "ForecastNoticeState" (
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "avgFinalCentsKwh" DOUBLE PRECISION NOT NULL,
    "tariffFingerprint" TEXT NOT NULL,
    "notifiedKey" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ForecastNoticeState_pkey" PRIMARY KEY ("userId","date")
);

-- CreateIndex
CREATE INDEX "ForecastObservation_kind_area_validAt_idx" ON "ForecastObservation"("kind", "area", "validAt");

-- CreateIndex
CREATE INDEX "ForecastObservation_provider_pointId_validAt_idx" ON "ForecastObservation"("provider", "pointId", "validAt");

-- CreateIndex
CREATE INDEX "ForecastObservation_availableAt_idx" ON "ForecastObservation"("availableAt");

-- CreateIndex
CREATE INDEX "ForecastCheckpoint_kind_from_idx" ON "ForecastCheckpoint"("kind", "from");

-- CreateIndex
CREATE INDEX "ForecastRun_startedAt_idx" ON "ForecastRun"("startedAt");

-- CreateIndex
CREATE INDEX "ForecastModel_status_createdAt_idx" ON "ForecastModel"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ForecastSnapshot_generatedAt_idx" ON "ForecastSnapshot"("generatedAt");

-- CreateIndex
CREATE INDEX "ForecastSnapshot_expiresAt_idx" ON "ForecastSnapshot"("expiresAt");

-- AddForeignKey
ALTER TABLE "ForecastSettings" ADD CONSTRAINT "ForecastSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForecastNoticeState" ADD CONSTRAINT "ForecastNoticeState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
