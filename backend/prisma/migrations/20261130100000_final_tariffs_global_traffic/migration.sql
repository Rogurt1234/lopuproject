-- AlterTable
ALTER TABLE "Preferences" ADD COLUMN     "energy" JSONB;

-- AlterTable
ALTER TABLE "AisVessel" ADD COLUMN     "flag" TEXT,
ADD COLUMN     "heading" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "TariffComponent" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameEt" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "valueExVat" DOUBLE PRECISION NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL,
    "validTo" TIMESTAMP(3),
    "sourceUrl" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TariffComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NetworkTariff" (
    "id" TEXT NOT NULL,
    "operator" TEXT NOT NULL,
    "operatorName" TEXT NOT NULL,
    "package" TEXT NOT NULL,
    "packageName" TEXT NOT NULL,
    "dayRate" DOUBLE PRECISION NOT NULL,
    "nightRate" DOUBLE PRECISION NOT NULL,
    "peakRate" DOUBLE PRECISION,
    "weekendPeakRate" DOUBLE PRECISION,
    "monthlyFee" JSONB NOT NULL,
    "rules" JSONB NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL,
    "validTo" TIMESTAMP(3),
    "sourceUrl" TEXT NOT NULL,
    "approvedSourceUrl" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NetworkTariff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Chokepoint" (
    "id" TEXT NOT NULL,
    "nameEt" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "geometry" JSONB NOT NULL,
    "sourceUrl" TEXT NOT NULL,

    CONSTRAINT "Chokepoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChokepointObservation" (
    "chokepointId" TEXT NOT NULL,
    "hour" TIMESTAMP(3) NOT NULL,
    "vesselCount" INTEGER NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'real',

    CONSTRAINT "ChokepointObservation_pkey" PRIMARY KEY ("chokepointId","hour")
);

-- CreateIndex
CREATE INDEX "TariffComponent_code_validFrom_validTo_idx" ON "TariffComponent"("code", "validFrom", "validTo");

-- CreateIndex
CREATE UNIQUE INDEX "TariffComponent_code_validFrom_key" ON "TariffComponent"("code", "validFrom");

-- CreateIndex
CREATE INDEX "NetworkTariff_operator_package_validFrom_validTo_idx" ON "NetworkTariff"("operator", "package", "validFrom", "validTo");

-- CreateIndex
CREATE UNIQUE INDEX "NetworkTariff_operator_package_validFrom_key" ON "NetworkTariff"("operator", "package", "validFrom");

-- CreateIndex
CREATE INDEX "ChokepointObservation_hour_idx" ON "ChokepointObservation"("hour");

-- AddForeignKey
ALTER TABLE "ChokepointObservation" ADD CONSTRAINT "ChokepointObservation_chokepointId_fkey" FOREIGN KEY ("chokepointId") REFERENCES "Chokepoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;
