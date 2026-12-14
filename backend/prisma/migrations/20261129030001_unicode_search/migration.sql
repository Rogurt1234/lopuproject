DROP INDEX "article_search_gin";
ALTER TABLE "Article" DROP COLUMN "searchVector";
ALTER TABLE "Article" ADD COLUMN "searchVector" tsvector GENERATED ALWAYS AS (
  to_tsvector('simple',lower(translate(coalesce(title,'') || ' ' || coalesce(summary,''),'ÕÄÖÜŠŽ','õäöüšž')))
) STORED;
CREATE INDEX article_search_gin ON "Article" USING GIN ("searchVector");
