-- CreateTable
CREATE TABLE "Experiment" (
    "id" TEXT NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'real',
    "key" TEXT NOT NULL,
    "title" JSONB NOT NULL,
    "unit" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "conversion" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "variants" JSONB NOT NULL,
    "salt" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Experiment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExperimentCounter" (
    "origin" TEXT NOT NULL,
    "experimentId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "exposures" BIGINT NOT NULL DEFAULT 0,
    "conversions" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "ExperimentCounter_pkey" PRIMARY KEY ("origin","experimentId","day","variantId")
);

-- CreateTable
CREATE TABLE "ExperimentLedger" (
    "origin" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "experimentId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "converted" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExperimentLedger_pkey" PRIMARY KEY ("origin","key")
);

-- CreateIndex
CREATE INDEX "Experiment_origin_status_startsAt_endsAt_idx" ON "Experiment"("origin", "status", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "Experiment_origin_createdAt_id_idx" ON "Experiment"("origin", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Experiment_origin_key_key" ON "Experiment"("origin", "key");

-- CreateIndex
CREATE INDEX "ExperimentCounter_day_idx" ON "ExperimentCounter"("day");

-- CreateIndex
CREATE INDEX "ExperimentLedger_expiresAt_idx" ON "ExperimentLedger"("expiresAt");

-- AddForeignKey
ALTER TABLE "ExperimentCounter" ADD CONSTRAINT "ExperimentCounter_experimentId_fkey" FOREIGN KEY ("experimentId") REFERENCES "Experiment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExperimentLedger" ADD CONSTRAINT "ExperimentLedger_experimentId_fkey" FOREIGN KEY ("experimentId") REFERENCES "Experiment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

