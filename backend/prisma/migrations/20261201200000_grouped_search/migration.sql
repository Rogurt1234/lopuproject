CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE FUNCTION hommik_search_fold(text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT lower(translate($1,'ÕÄÖÜŠŽАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ','õäöüšžабвгдеёжзийклмнопрстуфхцчшщъыьэюя'));
$$;
DROP INDEX article_search_gin;
ALTER TABLE "Article" DROP COLUMN "searchVector";
ALTER TABLE "Article" ADD COLUMN "searchVector" tsvector GENERATED ALWAYS AS (
  to_tsvector('simple',hommik_search_fold(coalesce(title,'') || ' ' || coalesce(summary,'')))
) STORED;
CREATE INDEX article_search_gin ON "Article" USING GIN ("searchVector");
CREATE FUNCTION hommik_trigram_fold(text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT translate(lower(translate($1,'ÕÄÖÜŠŽАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ','õäöüšžабвгдеёжзийклмнопрстуфхцчшщъыьэюя')),'õäöüšžабвгдеёжзийклмнопрстуфхцчшщъыьэюя','oaouszabvgdeejziiklmnoprstufhccssxyxeua');
$$;
CREATE INDEX article_title_trigram_gin ON "Article" USING gin(hommik_trigram_fold(title) gin_trgm_ops);
