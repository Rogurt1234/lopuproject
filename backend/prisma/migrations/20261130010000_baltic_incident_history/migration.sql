CREATE TABLE "BalticIncident" (
 "id" TEXT NOT NULL PRIMARY KEY, "title" TEXT NOT NULL, "assetIds" JSONB NOT NULL,
 "startedAt" TIMESTAMP(3) NOT NULL, "endedAt" TIMESTAMP(3), "severity" INTEGER NOT NULL,
 "source" TEXT NOT NULL, "sourceUrl" TEXT NOT NULL, "location" JSONB
);
CREATE INDEX "BalticIncident_startedAt_idx" ON "BalticIncident"("startedAt");
