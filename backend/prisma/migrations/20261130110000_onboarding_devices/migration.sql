-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "onboardingCompletedAt" TIMESTAMP(3),
ADD COLUMN     "onboardingProgress" JSONB,
ADD COLUMN     "onboardingSkippedAt" TIMESTAMP(3),
ADD COLUMN     "onboardingStatus" TEXT NOT NULL DEFAULT 'pending';

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "onboardingEligible" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Preferences" ADD COLUMN     "document" JSONB,
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "StreamMessage" ADD COLUMN     "deviceGeneration" INTEGER,
ADD COLUMN     "recipientDeviceId" TEXT;

-- CreateTable
CREATE TABLE "GuestSession" (
    "id" TEXT NOT NULL,
    "preferences" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "progress" JSONB,
    "promptedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),

    CONSTRAINT "GuestSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "serialHash" TEXT NOT NULL,
    "serialSuffix" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "ownerId" TEXT,
    "generation" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL DEFAULT 'Hommik',
    "room" TEXT,
    "settings" JSONB NOT NULL,
    "health" JSONB,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PairingCode" (
    "hash" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PairingCode_pkey" PRIMARY KEY ("hash")
);

-- CreateTable
CREATE TABLE "DevicePlan" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "generation" INTEGER NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DevicePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceAction" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "generation" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT,
    "error" TEXT,

    CONSTRAINT "DeviceAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceRelease" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "downloadUrl" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "rolloutPercent" INTEGER NOT NULL,
    "rollback" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceRelease_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceEngagement" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "generation" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "sceneId" TEXT NOT NULL,
    "articleId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeviceEngagement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceShown" (
    "deviceId" TEXT NOT NULL,
    "generation" INTEGER NOT NULL,
    "storyKey" TEXT NOT NULL,
    "shownAt" TIMESTAMP(3) NOT NULL,
    "outletCount" INTEGER NOT NULL,
    "importance" INTEGER NOT NULL,
    "isBreaking" BOOLEAN NOT NULL,

    CONSTRAINT "DeviceShown_pkey" PRIMARY KEY ("deviceId","generation","storyKey")
);

-- CreateTable
CREATE TABLE "InterestWeight" (
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterestWeight_pkey" PRIMARY KEY ("userId","kind","value")
);

-- CreateTable
CREATE TABLE "ShortLink" (
    "code" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "generation" INTEGER NOT NULL,
    "articleId" TEXT NOT NULL,
    "scannedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShortLink_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "GuestSession_expiresAt_idx" ON "GuestSession"("expiresAt");

-- CreateIndex
CREATE INDEX "AccountToken_userId_kind_idx" ON "AccountToken"("userId", "kind");

-- CreateIndex
CREATE INDEX "AccountToken_expiresAt_idx" ON "AccountToken"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Device_serialHash_key" ON "Device"("serialHash");

-- CreateIndex
CREATE UNIQUE INDEX "Device_tokenHash_key" ON "Device"("tokenHash");

-- CreateIndex
CREATE INDEX "Device_ownerId_idx" ON "Device"("ownerId");

-- CreateIndex
CREATE INDEX "Device_lastSeenAt_id_idx" ON "Device"("lastSeenAt", "id");

-- CreateIndex
CREATE INDEX "PairingCode_deviceId_idx" ON "PairingCode"("deviceId");

-- CreateIndex
CREATE INDEX "DevicePlan_deviceId_generation_cacheKey_expiresAt_idx" ON "DevicePlan"("deviceId", "generation", "cacheKey", "expiresAt");

-- CreateIndex
CREATE INDEX "DeviceAction_deviceId_generation_expiresAt_idx" ON "DeviceAction"("deviceId", "generation", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceRelease_version_channel_key" ON "DeviceRelease"("version", "channel");

-- CreateIndex
CREATE INDEX "DeviceEngagement_deviceId_generation_occurredAt_idx" ON "DeviceEngagement"("deviceId", "generation", "occurredAt");

-- CreateIndex
CREATE INDEX "ShortLink_deviceId_generation_idx" ON "ShortLink"("deviceId", "generation");

-- CreateIndex
CREATE INDEX "StreamMessage_recipientDeviceId_deviceGeneration_id_idx" ON "StreamMessage"("recipientDeviceId", "deviceGeneration", "id");

-- AddForeignKey
ALTER TABLE "AccountToken" ADD CONSTRAINT "AccountToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairingCode" ADD CONSTRAINT "PairingCode_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevicePlan" ADD CONSTRAINT "DevicePlan_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceAction" ADD CONSTRAINT "DeviceAction_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceEngagement" ADD CONSTRAINT "DeviceEngagement_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceShown" ADD CONSTRAINT "DeviceShown_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterestWeight" ADD CONSTRAINT "InterestWeight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShortLink" ADD CONSTRAINT "ShortLink_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing accounts have already used the application; never force onboarding again.
UPDATE "User" SET "onboardingStatus"='completed', "onboardingCompletedAt"="createdAt";
