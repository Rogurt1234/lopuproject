ALTER TABLE "Article" ADD COLUMN "primaryCountry" TEXT;
ALTER TABLE "Article" ADD COLUMN "mentionedCountries" JSONB NOT NULL DEFAULT '[]';
