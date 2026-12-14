ALTER TABLE "Article" ADD COLUMN "searchVector" tsvector GENERATED ALWAYS AS (to_tsvector('simple',coalesce(title,'') || ' ' || coalesce(summary,''))) STORED;
CREATE INDEX article_search_gin ON "Article" USING GIN ("searchVector");
