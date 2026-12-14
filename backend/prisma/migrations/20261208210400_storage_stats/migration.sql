ALTER TABLE "TransitFeed" ADD COLUMN "sourceBytes" INTEGER;

CREATE TABLE "StorageSample" (
  "date" DATE PRIMARY KEY,
  "measuredAt" TIMESTAMP(3) NOT NULL,
  "postgresBytes" BIGINT NOT NULL,
  "files" JSONB NOT NULL,
  "tables" JSONB NOT NULL
);
