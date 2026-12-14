ALTER TABLE "Device" ADD COLUMN "remoteProfile" JSONB,
  ADD COLUMN "remoteMode" TEXT NOT NULL DEFAULT 'everyone_view',
  ADD COLUMN "remoteLockedUntil" TIMESTAMP(3),
  ADD COLUMN "remoteNotifications" TEXT NOT NULL DEFAULT 'daily';

CREATE TABLE "DeviceRemoteCode" (
  "hash" TEXT NOT NULL PRIMARY KEY,
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "validFrom" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "DeviceRemoteCode_deviceId_generation_idx" ON "DeviceRemoteCode"("deviceId","generation");
CREATE INDEX "DeviceRemoteCode_expiresAt_idx" ON "DeviceRemoteCode"("expiresAt");

CREATE TABLE "DeviceRemoteSession" (
  "hash" TEXT NOT NULL PRIMARY KEY,
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "full" BOOLEAN NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "DeviceRemoteSession_deviceId_generation_idx" ON "DeviceRemoteSession"("deviceId","generation");
CREATE INDEX "DeviceRemoteSession_expiresAt_idx" ON "DeviceRemoteSession"("expiresAt");

CREATE TABLE "DeviceRemoteChange" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "source" TEXT NOT NULL,
  "sessionHash" TEXT,
  "tokenHash" TEXT,
  "fields" TEXT[] NOT NULL,
  "before" JSONB NOT NULL,
  "after" JSONB NOT NULL,
  "undoneAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "DeviceRemoteChange_deviceId_generation_createdAt_idx" ON "DeviceRemoteChange"("deviceId","generation","createdAt");
CREATE INDEX "DeviceRemoteChange_sessionHash_createdAt_idx" ON "DeviceRemoteChange"("sessionHash","createdAt");
CREATE INDEX "DeviceRemoteChange_createdAt_idx" ON "DeviceRemoteChange"("createdAt");

CREATE TABLE "DeviceRemoteShown" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "sceneId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "phoneUrl" TEXT,
  "shownAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "DeviceRemoteShown_deviceId_generation_shownAt_idx" ON "DeviceRemoteShown"("deviceId","generation","shownAt");

CREATE TABLE "DeviceRemoteScanDay" (
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "date" DATE NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("deviceId","generation","date")
);
CREATE INDEX "DeviceRemoteScanDay_date_idx" ON "DeviceRemoteScanDay"("date");
