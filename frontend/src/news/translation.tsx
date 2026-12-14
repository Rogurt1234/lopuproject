import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/endpoints';
import type { Article } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';

export type ArticleTranslation = NonNullable<Awaited<ReturnType<typeof api.translations>>['items'][number]['translation']>;
export type TranslationLookup = (articleId: string) => ArticleTranslation | null;

const BATCH = 20;
const none: TranslationLookup = () => null;

/**
 * Machine translations of the visible headlines into the page language (Estonian or English). Requests go in batches of 20. Until a translation arrives, and whenever none exists, the
 * original text stays on screen; a failed lookup never blocks the list.
 */
export function useTranslations(articles: Pick<Article, 'id'>[]): TranslationLookup {
  const { lang } = useI18n();
  const ids = [...new Set(articles.map((article) => article.id))].sort();
  const query = useQuery({
    queryKey: ['translations', lang, ids.join(',')],
    enabled: ids.length > 0,
    staleTime: 60 * 60_000,
    retry: false,
    queryFn: async () => {
      const chunks = Array.from({ length: Math.ceil(ids.length / BATCH) }, (_, index) => ids.slice(index * BATCH, (index + 1) * BATCH));
      const answers = await Promise.all(chunks.map((chunk) => api.translations(chunk, lang)));
      const found = new Map<string, ArticleTranslation>();
      for (const answer of answers) {
        for (const item of answer.items) {
          if (item.available && item.translation?.machineTranslated) found.set(item.articleId, item.translation);
        }
      }
      return found;
    },
  });
  const map = query.data;
  return map ? (articleId) => map.get(articleId) ?? null : none;
}

/**
 * A headline that may be machine translated: the translation is labelled as such, credits the engine and can be
 * switched back to the publisher's original. Nothing here implies the publisher wrote the translation.
 */
export function TranslatedTitle({ article, translation }: { article: Article; translation: ArticleTranslation | null }) {
  const { t } = useI18n();
  const [original, setOriginal] = useState(false);
  const shown = translation && !original ? translation : null;
  return (
    // Spans only: this sits inside a heading.
    <span className="block">
      <a href={article.url} className="hover:underline" lang={shown ? shown.language : undefined}>
        {shown ? shown.title : article.title}
      </a>
      {translation && (
        <span className="mt-0.5 block font-sans text-xs font-normal text-muted">
          {!original && (
            <>
              {t.news.machineTranslated}{' '}
              (
              <a href={translation.attribution.url} target="_blank" rel="noreferrer" className="underline">
                {translation.attribution.name}
              </a>
              ) ·{' '}
            </>
          )}
          <button type="button" aria-pressed={original} className="underline hover:text-ink" onClick={() => setOriginal((value) => !value)}>
            {original ? t.news.showTranslation : t.news.showOriginal}
          </button>
        </span>
      )}
    </span>
  );
}

/** "Ametlik allikas": the item comes from a public authority's own feed. Not a trust score or an alert. */
export function OfficialMark({ article }: { article: Pick<Article, 'official'> }) {
  const { t } = useI18n();
  if (!article.official) return null;
  return <span className="border border-rule px-1 text-[11px] font-medium text-ink">{t.news.official}</span>;
}
