import { Bookmark, BookmarkCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToggleSave } from '../../api/queries';
import type { Article } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { useI18n } from '../../i18n/I18nProvider';

const base = 'inline-flex size-8 shrink-0 items-center justify-center hover:text-ink';

export function SaveButton({ article }: { article: Article }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const toggle = useToggleSave();

  if (!user) {
    return (
      <Link to="/login" className={`${base} text-muted`} aria-label={t.news.loginToSave} title={t.news.loginToSave}>
        <Bookmark aria-hidden="true" className="size-4" />
      </Link>
    );
  }

  const label = article.saved ? t.news.unsave : t.news.save;
  return (
    <button
      type="button"
      className={`${base} ${article.saved ? 'text-accent' : 'text-muted'}`}
      aria-pressed={article.saved}
      aria-label={label}
      title={toggle.isError ? t.news.saveFailed : label}
      onClick={() => toggle.mutate({ article, saved: !article.saved })}
    >
      {article.saved ? (
        <BookmarkCheck aria-hidden="true" className="size-4" fill="currentColor" strokeWidth={1.5} />
      ) : (
        <Bookmark aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}
