ALTER TABLE "Preferences" ADD COLUMN "adminModeEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "AdminAudit" ADD COLUMN "before" JSONB;
ALTER TABLE "AdminAudit" ADD COLUMN "after" JSONB;
CREATE TABLE "Questionnaire" (
  "userId" TEXT NOT NULL PRIMARY KEY,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "answers" JSONB NOT NULL DEFAULT '{}',
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "Questionnaire_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Questionnaire_startedAt_idx" ON "Questionnaire"("startedAt");
CREATE TABLE "LoanSettings" (
  "userId" TEXT NOT NULL PRIMARY KEY,
  "value" JSONB NOT NULL,
  CONSTRAINT "LoanSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "DailyActivitySketch" (
  "day" TEXT NOT NULL,
  "signupWeek" TEXT NOT NULL,
  "registers" BYTEA NOT NULL,
  PRIMARY KEY ("day","signupWeek")
);
CREATE INDEX "DailyActivitySketch_day_idx" ON "DailyActivitySketch"("day");
