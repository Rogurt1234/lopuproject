-- PostgreSQL search indexes survive ADD COLUMN; backfill metadata without changing content.
UPDATE "Article" SET "firstSeenAt"="fetchedAt";
UPDATE "Article" SET "origin"='fixture' WHERE "id" LIKE 'fixture-%';
UPDATE "ApiCache" SET "origin"='fixture' WHERE EXISTS (SELECT 1 FROM "ApiCache" WHERE "key"='system:fixtures');
