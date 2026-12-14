import { useSearchParams } from 'react-router-dom';
import { CalendarSettings } from '../calendar/CalendarSettings';
import { PageHeader } from '../components/PageHeader';
import { useI18n } from '../i18n/I18nProvider';

/** /seaded/kalender (also where Google's authorization returns, with `?connection=`). */
export default function CalendarPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const raw = params.get('connection');
  const result = raw === 'connected' || raw === 'cancelled' || raw === 'failed' ? raw : null;
  return (
    <div>
      <PageHeader title={t.calendar.title} lead={t.calendar.lead} />
      <CalendarSettings result={result} />
    </div>
  );
}
