ALTER TABLE "CalendarConnection" ADD COLUMN "wallPrivacy" TEXT NOT NULL DEFAULT 'title_only',
  ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "needsReconnect" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "syncState" TEXT,
  ADD COLUMN "failureSince" TIMESTAMP(3),
  ADD COLUMN "retryAt" TIMESTAMP(3),
  ADD COLUMN "failureCount" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "CalendarEvent" (
  "connectionId" TEXT NOT NULL REFERENCES "CalendarConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "externalId" TEXT NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "payload" JSONB NOT NULL,
  PRIMARY KEY ("connectionId", "externalId", "startsAt")
);
CREATE INDEX "CalendarEvent_connectionId_startsAt_endsAt_idx" ON "CalendarEvent"("connectionId","startsAt","endsAt");
CREATE INDEX "CalendarEvent_endsAt_idx" ON "CalendarEvent"("endsAt");
