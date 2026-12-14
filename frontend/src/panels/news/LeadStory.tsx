import type { Article } from '../../api/types';
import { useI18n } from '../../i18n/I18nProvider';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { ReportButton } from '../../news/ReportButton';
import { OfficialMark, TranslatedTitle, type ArticleTranslation } from '../../news/translation';
import { SaveButton } from './SaveButton';

export function LeadStory({ article, translation = null }: { article: Article; translation?: ArticleTranslation | null }) {
  const { fmt } = useI18n();
  // Phones lead with the headline: a full-size publisher photo costs seconds and data on mobile.
  const roomy = useMediaQuery('(min-width: 640px)');
  return (
    <article className="flex flex-col gap-3">
      {article.imageUrl && roomy && (
        <img
          src={article.imageUrl}
          alt=""
          // The box is 3:2 (the publisher original until articles carry the backend's variants: request D18).
          width={600}
          height={400}
          // The lead photo is usually the largest thing on the page: fetch it first.
          loading="eager"
          fetchPriority="high"
          className="aspect-[3/2] w-full border border-rule object-cover"
        />
      )}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
            <time dateTime={article.publishedAt}>{fmt.stamp(article.publishedAt)}</time>
            <span aria-hidden="true">·</span>
            {article.sourceName}
            <OfficialMark article={article} />
          </p>
          <h3 className="mt-1 font-serif text-[1.75rem] font-semibold leading-[1.15] tracking-tight">
            <TranslatedTitle article={article} translation={translation} />
          </h3>
        </div>
        <div className="flex shrink-0 flex-col items-center">
          <SaveButton article={article} />
          <ReportButton article={article} />
        </div>
      </div>
      {(translation?.summary || article.summary) && (
        <p className="max-w-prose text-[15px] leading-relaxed">{translation?.summary || article.summary}</p>
      )}
    </article>
  );
}
