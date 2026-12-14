import { useI18n } from '../i18n/I18nProvider';

/** "Uuendatud 14:05 · vahemälust": when the data was fetched, and whether it is a cached fallback. */
export function StaleNote({ updatedAt, stale }: { updatedAt: string; stale: boolean }) {
  const { t, fmt } = useI18n();
  return (
    <p className="text-xs text-muted">
      <time dateTime={updatedAt}>{t.state.updated(fmt.stamp(updatedAt))}</time>
      {stale && <span className="text-dear"> · {t.state.fromCache}</span>}
    </p>
  );
}
