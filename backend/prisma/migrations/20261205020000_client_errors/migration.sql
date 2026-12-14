CREATE TABLE "ClientError" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "deviceId" TEXT,
  "deviceGeneration" INTEGER,
  "origin" TEXT NOT NULL DEFAULT 'real',
  "routeTemplate" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "errorName" TEXT NOT NULL,
  "frames" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClientError_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ClientError_origin_createdAt_id_idx" ON "ClientError"("origin","createdAt","id");
CREATE INDEX "ClientError_userId_createdAt_idx" ON "ClientError"("userId","createdAt");
CREATE INDEX "ClientError_deviceId_deviceGeneration_createdAt_idx" ON "ClientError"("deviceId","deviceGeneration","createdAt");
ALTER TABLE "ClientError" ADD CONSTRAINT "ClientError_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientError" ADD CONSTRAINT "ClientError_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE SET NULL ON UPDATE CASCADE;
