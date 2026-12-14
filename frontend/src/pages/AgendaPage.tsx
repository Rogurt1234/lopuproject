import { useQuery } from '@tanstack/react-query';
import { Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { calendarApi } from '../api/calendars';
import { AgendaList } from '../calendar/AgendaList';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';

/** The calendar module's detail view: the next seven days from every calendar the reader may see. */
export default function AgendaPage() {
  const { t } = useI18n();
  const agenda = useQuery({ queryKey: ['calendar-agenda', 7], queryFn: () => calendarApi.agenda(7) });
  return (
    <>
      <PageHeader title={t.overview.calendarPage} lead={t.overview.calendarLead}>
        <Link to="/seaded/kalender" className="button-quiet">
          <Settings2 aria-hidden="true" className="size-4" />
          {t.overview.manageCalendars}
        </Link>
      </PageHeader>
      <div className="max-w-3xl py-6">
        <QueryView query={agenda} skeleton={<SkeletonLines count={6} />}>
          {(data) => <AgendaList agenda={data} />}
        </QueryView>
      </div>
    </>
  );
}
