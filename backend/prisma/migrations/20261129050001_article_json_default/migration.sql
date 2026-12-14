-- Keep the JSON default explicit in both provider migration histories.
ALTER TABLE "Article" ALTER COLUMN "countries" SET DEFAULT '[]'::jsonb;
