ALTER TABLE "Device" ADD COLUMN "setupRecoveryHash" TEXT,
  ADD COLUMN "setupBootId" TEXT,
  ADD COLUMN "setupPhoneHash" TEXT,
  ADD COLUMN "setupPhoneUntil" TIMESTAMP(3),
  ADD COLUMN "setupPhoneCodeHash" TEXT;
CREATE UNIQUE INDEX "Device_setupRecoveryHash_key" ON "Device"("setupRecoveryHash");
CREATE UNIQUE INDEX "Device_setupPhoneHash_key" ON "Device"("setupPhoneHash");

CREATE TABLE "DeviceSetupCode" (
  "hash" TEXT NOT NULL PRIMARY KEY,
  "shortCodeHash" TEXT NOT NULL UNIQUE,
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "model" TEXT,
  "screenSize" JSONB,
  "orientation" TEXT
);
CREATE INDEX "DeviceSetupCode_deviceId_expiresAt_idx" ON "DeviceSetupCode"("deviceId", "expiresAt");
CREATE INDEX "DeviceSetupCode_expiresAt_idx" ON "DeviceSetupCode"("expiresAt");

CREATE TABLE "DeviceClaimAudit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "DeviceClaimAudit_deviceId_createdAt_idx" ON "DeviceClaimAudit"("deviceId", "createdAt");
CREATE INDEX "DeviceClaimAudit_userId_idx" ON "DeviceClaimAudit"("userId");
