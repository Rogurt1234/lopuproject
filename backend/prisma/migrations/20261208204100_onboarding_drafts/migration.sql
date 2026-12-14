ALTER TABLE "Device" ADD COLUMN "setupPreviewedAt" TIMESTAMP(3);

CREATE TABLE "OnboardingDraft" (
  "id" UUID PRIMARY KEY,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "deviceId" TEXT REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "setupPhoneHash" TEXT,
  "generation" INTEGER,
  "bootId" TEXT,
  "answers" JSONB NOT NULL DEFAULT '{}',
  "progress" JSONB NOT NULL DEFAULT '{}',
  "addressSecret" TEXT,
  "calendarSecret" TEXT,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "OnboardingDraft_expiresAt_idx" ON "OnboardingDraft" ("expiresAt");
CREATE INDEX "OnboardingDraft_deviceId_createdAt_idx" ON "OnboardingDraft" ("deviceId", "createdAt");

CREATE TABLE "PendingSetupClaim" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "deviceId" TEXT NOT NULL UNIQUE REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "bootId" TEXT NOT NULL,
  "phoneHash" TEXT NOT NULL,
  "screenSize" JSONB NOT NULL,
  "orientation" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "PendingSetupClaim_expiresAt_idx" ON "PendingSetupClaim" ("expiresAt");

CREATE TABLE "OnboardingFunnel" (
  "step" TEXT PRIMARY KEY,
  "started" INTEGER NOT NULL DEFAULT 0,
  "completed" INTEGER NOT NULL DEFAULT 0,
  "skipped" INTEGER NOT NULL DEFAULT 0,
  "totalDurationMs" BIGINT NOT NULL DEFAULT 0
);
