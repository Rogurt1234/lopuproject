import { useSaved } from '../api/queries';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { NewsRow } from '../panels/news/NewsRow';

export function SavedPage() {
  const { t } = useI18n();
  const saved = useSaved(true);
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.saved.title} lead={t.saved.lead} />
      <div className="py-2">
        <QueryView query={saved} skeleton={<div className="py-4"><SkeletonLines count={8} className="h-5" /></div>}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="py-6 text-muted">{t.saved.empty}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {data.items.map((article) => (
                  <NewsRow key={article.id} article={article} showSummary />
                ))}
              </ul>
            )
          }
        </QueryView>
      </div>
    </div>
  );
}
