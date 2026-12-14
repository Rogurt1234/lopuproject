import { useQuery } from '@tanstack/react-query';
import { getApiV1AdminStatus } from '@hommik/api-client';
import { hommik } from '../api/client';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';

export default function AdminPage() {
  const { t, fmt } = useI18n();
  const status = useQuery({
    queryKey: ['admin-status'],
    queryFn: ({ signal }) => getApiV1AdminStatus(hommik, { signal }),
    retry: false,
  });
  return (
    <section className="space-y-4 py-6">
      <h1 className="font-serif text-3xl font-semibold">{t.admin.title}</h1>
      <QueryView query={status} skeleton={<SkeletonLines count={3} />}>
        {(data) => (
          <dl className="space-y-2">
            <div className="flex items-baseline gap-2">
              <dt>{t.admin.connectedDevices}</dt><dd>{data.connectedDevices}</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt>{t.admin.failedRequests}</dt><dd>{data.deadLetterCount}</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt>{t.admin.updated}</dt><dd>{fmt.stamp(data.updatedAt)}</dd>
            </div>
          </dl>
        )}
      </QueryView>
    </section>
  );
}
