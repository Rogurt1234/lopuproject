ALTER TABLE "DeviceAction" ADD COLUMN "requestedBy" TEXT REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "DeviceAction_requestedBy_idx" ON "DeviceAction"("requestedBy");

CREATE TABLE "DeviceRotationTrial" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "deviceId" TEXT NOT NULL UNIQUE REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "orientation" TEXT NOT NULL,
  "rotationDegrees" INTEGER NOT NULL,
  "applied" BOOLEAN NOT NULL DEFAULT false,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "DeviceRotationTrial_expiresAt_idx" ON "DeviceRotationTrial"("expiresAt");
