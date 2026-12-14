import type { Article } from '../../api/types';
import { ReportButton } from '../../news/ReportButton';
import { OfficialMark, TranslatedTitle, type ArticleTranslation } from '../../news/translation';
import { useI18n } from '../../i18n/I18nProvider';
import { SaveButton } from './SaveButton';

/** One compact headline: time · source, then the title (machine translated when one exists). */
export function NewsRow({
  article,
  showSummary = false,
  translation = null,
}: {
  article: Article;
  showSummary?: boolean;
  translation?: ArticleTranslation | null;
}) {
  const { fmt } = useI18n();
  const summary = translation?.summary || article.summary;
  return (
    <li className="flex gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <time dateTime={article.publishedAt}>{fmt.stamp(article.publishedAt)}</time>
          <span aria-hidden="true">·</span>
          {article.sourceName}
          <OfficialMark article={article} />
        </p>
        <h3 className="mt-0.5 font-serif text-[17px] font-medium leading-snug">
          <TranslatedTitle article={article} translation={translation} />
        </h3>
        {showSummary && summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{summary}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-center">
        <SaveButton article={article} />
        <ReportButton article={article} />
      </div>
    </li>
  );
}
