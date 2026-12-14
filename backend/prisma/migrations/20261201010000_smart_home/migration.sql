-- CreateTable
CREATE TABLE "HomeIntegration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "transport" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "deviceId" TEXT,
    "secret" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "connected" BOOLEAN NOT NULL DEFAULT false,
    "automationReady" BOOLEAN NOT NULL DEFAULT false,
    "truncated" BOOLEAN NOT NULL DEFAULT false,
    "lastSuccessAt" TIMESTAMP(3),
    "lastError" TEXT,
    "origin" TEXT NOT NULL DEFAULT 'real',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeEntity" (
    "integrationId" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL,
    "onSinceAt" TIMESTAMP(3),

    CONSTRAINT "HomeEntity_pkey" PRIMARY KEY ("integrationId","entityId")
);

-- CreateTable
CREATE TABLE "HomeAction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "integrationId" TEXT,
    "entityId" TEXT,
    "deviceId" TEXT,
    "generation" INTEGER,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "priority" INTEGER NOT NULL DEFAULT 2,
    "requestKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "request" TEXT NOT NULL,
    "result" JSONB,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMP(3),
    "claimToken" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "HomeAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "params" JSONB NOT NULL,
    "overrideMode" TEXT NOT NULL DEFAULT 'auto',
    "overrideUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationPlan" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationAction" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "on" BOOLEAN NOT NULL,
    "plannedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "homeActionId" TEXT,
    "error" TEXT,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "AutomationAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationEnergyDay" (
    "ruleId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "kwh" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "shiftedKwh" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costEur" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "uniformCostEur" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unpricedKwh" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "meterReadings" INTEGER NOT NULL DEFAULT 0,
    "powerReadings" INTEGER NOT NULL DEFAULT 0,
    "coverageMinutes" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "AutomationEnergyDay_pkey" PRIMARY KEY ("ruleId","date")
);

-- CreateTable
CREATE TABLE "AutomationRuntimeDay" (
    "ruleId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "minutes" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "AutomationRuntimeDay_pkey" PRIMARY KEY ("ruleId","date")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomeIntegration_key_key" ON "HomeIntegration"("key");

-- CreateIndex
CREATE INDEX "HomeIntegration_userId_kind_idx" ON "HomeIntegration"("userId", "kind");

-- CreateIndex
CREATE INDEX "HomeIntegration_deviceId_idx" ON "HomeIntegration"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "HomeAction_requestKey_key" ON "HomeAction"("requestKey");

-- CreateIndex
CREATE INDEX "HomeAction_deviceId_generation_status_nextAttemptAt_idx" ON "HomeAction"("deviceId", "generation", "status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "HomeAction_status_expiresAt_idx" ON "HomeAction"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "HomeAction_status_priority_createdAt_idx" ON "HomeAction"("status", "priority", "createdAt");

-- CreateIndex
CREATE INDEX "HomeAction_userId_createdAt_idx" ON "HomeAction"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AutomationRule_userId_enabled_idx" ON "AutomationRule"("userId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "AutomationRule_integrationId_entityId_key" ON "AutomationRule"("integrationId", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "AutomationPlan_ruleId_date_key" ON "AutomationPlan"("ruleId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "AutomationAction_key_key" ON "AutomationAction"("key");

-- CreateIndex
CREATE INDEX "AutomationAction_status_plannedAt_idx" ON "AutomationAction"("status", "plannedAt");

-- CreateIndex
CREATE INDEX "AutomationAction_ruleId_plannedAt_id_idx" ON "AutomationAction"("ruleId", "plannedAt", "id");

-- AddForeignKey
ALTER TABLE "HomeIntegration" ADD CONSTRAINT "HomeIntegration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeEntity" ADD CONSTRAINT "HomeEntity_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "HomeIntegration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeAction" ADD CONSTRAINT "HomeAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeAction" ADD CONSTRAINT "HomeAction_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "HomeIntegration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationRule" ADD CONSTRAINT "AutomationRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationRule" ADD CONSTRAINT "AutomationRule_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "HomeIntegration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationPlan" ADD CONSTRAINT "AutomationPlan_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationAction" ADD CONSTRAINT "AutomationAction_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationEnergyDay" ADD CONSTRAINT "AutomationEnergyDay_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationRuntimeDay" ADD CONSTRAINT "AutomationRuntimeDay_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;
