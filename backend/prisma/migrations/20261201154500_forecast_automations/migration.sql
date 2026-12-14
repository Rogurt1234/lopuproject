-- AlterTable
ALTER TABLE "AutomationRule" ADD COLUMN     "taskCompletedMinutes" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "taskStartedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AutomationEnergyDay" ADD COLUMN     "unbaselinedKwh" DOUBLE PRECISION NOT NULL DEFAULT 0;
