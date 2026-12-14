import { Flag } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { api, type FeedbackInput } from '../api/endpoints';
import { CATEGORY_IDS, type Article } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useCategoryName } from '../world/category';
import { Dialog, DialogContent, DialogTitle } from '../components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/ui/tooltip';

/** Price mistakes are reported on electricity, not on articles. */
type Issue = Exclude<FeedbackInput['issue'], 'price'>;
const ISSUES: Issue[] = ['category', 'location', 'source', 'other'];
const MAX_COMMENT = 2000;

/**
 * "See on vale": reports a wrong category, place or source on an article. One request id is made per report and
 * reused on retry, so a resend never files it twice. Signed-out readers are sent to sign in.
 */
export function ReportButton({ article }: { article: Article }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex size-11 items-center justify-center rounded-md text-muted hover:text-ink"
            aria-label={t.feedback.open(article.title)}
          >
            <Flag aria-hidden="true" className="size-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{t.feedback.button}</TooltipContent>
      </Tooltip>
      {open && <ReportDialog article={article} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Mounted only while open, so a long list carries one button per item, not one form per item. */
function ReportDialog({ article, onClose }: { article: Article; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="gap-0 bg-paper p-0 sm:max-w-[32rem]">
        <DialogTitle className="sr-only">{t.feedback.button}</DialogTitle>
        <ReportForm article={article} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function ReportForm({ article, onClose }: { article: Article; onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const { user } = useAuth();
  const categoryName = useCategoryName();
  const [issue, setIssue] = useState<Issue>('category');
  const [category, setCategory] = useState<string>('');
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'limited' | 'failed'>('idle');
  // Made once per report and kept across retries.
  const requestId = useRef(crypto.randomUUID());

  if (!user) {
    return (
      <div className="p-5">
        <p>{t.feedback.signIn}</p>
        <div className="mt-4 flex gap-3">
          <Link to="/login" className="button">
            {t.header.login}
          </Link>
          <button type="button" className="button-quiet h-11" onClick={onClose}>
            {t.nav.close}
          </button>
        </div>
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus('busy');
    const expected = CATEGORY_IDS.find((value) => value === category) ?? null;
    try {
      await api.sendFeedback({
        requestId: requestId.current,
        itemType: 'article',
        itemId: article.id,
        issue,
        comment: comment.trim(),
        context: {
          title: article.title,
          sourceId: article.source,
          expectedCategory: issue === 'category' ? expected : null,
          expectedCountry: null,
          expectedPriceCentsKwh: null,
        },
      });
      setStatus('sent');
    } catch (error) {
      setStatus(error instanceof ApiError && error.status === 429 ? 'limited' : 'failed');
    }
  };

  if (status === 'sent') {
    return (
      <div className="p-5" role="status">
        <p>{t.feedback.thanks}</p>
        <button type="button" className="button mt-4" onClick={onClose}>
          {t.nav.close}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <h2 className="font-serif text-xl font-semibold">{t.feedback.button}</h2>
      <p className="line-clamp-2 text-sm text-muted">{article.title}</p>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t.feedback.whatWrong}</legend>
        <div className="grid gap-1">
          {ISSUES.map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-2">
              <input type="radio" name={`${id}-issue`} checked={issue === value} onChange={() => setIssue(value)} />
              {t.feedback.issues[value]}
            </label>
          ))}
        </div>
      </fieldset>
      {issue === 'category' && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t.feedback.expectedCategory}</span>
          <select className="field" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">{t.feedback.dontKnow}</option>
            {CATEGORY_IDS.map((value) => (
              <option key={value} value={value}>
                {categoryName(value)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block text-sm">
        <span className="mb-1 block font-medium">{t.feedback.comment}</span>
        <textarea
          className="field h-28 py-2"
          maxLength={MAX_COMMENT}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          aria-describedby={`${id}-privacy`}
        />
        <span id={`${id}-privacy`} className="mt-1 block text-xs text-muted">
          {t.feedback.privacy}
        </span>
      </label>
      <p role="alert" className="min-h-5 text-sm text-dear">
        {status === 'limited' ? t.feedback.limited : status === 'failed' ? t.feedback.failed : null}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="button" disabled={status === 'busy'}>
          {t.feedback.send}
        </button>
        <button type="button" className="button-quiet h-11" onClick={onClose}>
          {t.nav.close}
        </button>
      </div>
    </form>
  );
}
