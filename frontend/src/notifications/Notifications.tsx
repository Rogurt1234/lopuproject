import { useMutation, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { v10 } from '../api/v10';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { PreferencesEditorProvider } from '../onboarding/PreferencesEditor';
import { AlertRules } from './AlertRules';
import { useNotifications, type Extra } from './Bell';
import { useListMotion } from '../motion/useListMotion';

const NotificationsStep = lazy(() => import('../onboarding/steps/NotificationsStep').then((m) => ({ default: m.NotificationsStep })));

/** /teavitused: the inbox, and the rules written as sentences. */
export default function NotificationsPage() {
  const { t, fmt } = useI18n();
  const client = useQueryClient();
  const notifications = useNotifications();
  const inbox = useListMotion<HTMLUListElement>();
  const read = useMutation({
    mutationFn: (id: string) => v10.markRead(id),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['notifications'] }),
  });
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.notifications.title} lead={t.notifications.lead} />
      <section aria-labelledby="inbox-heading" className="py-6">
        <h2 id="inbox-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
          {t.notifications.inbox(notifications.data?.unreadCount ?? 0)}
        </h2>
        <QueryView query={notifications} skeleton={<SkeletonLines count={5} />}>
          {(data) =>
            data.notifications.length === 0 ? (
              <p className="py-3 text-sm text-muted">{t.notifications.empty}</p>
            ) : (
              <ul ref={inbox} className="divide-y divide-rule">
                {(data.notifications as Extra[]).map((item) => (
                  <li key={item.id} className={`flex items-start gap-3 py-3 ${item.readAt ? 'text-muted' : ''}`}>
                    <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${item.readAt ? 'bg-transparent' : 'bg-dear'}`} />
                    <div className="min-w-0 flex-1">
                      <p className={item.readAt ? '' : 'font-medium'}>{item.title}</p>
                      {item.body && <p className="text-sm">{item.body}</p>}
                      <p className="text-xs text-muted">
                        {fmt.stamp(item.createdAt)}
                        {item.eventId && (
                          <>
                            {' · '}
                            <Link to={`/maailm?sundmus=${encodeURIComponent(item.eventId)}`} className="text-accent underline">
                              {t.notifications.showOnMap}
                            </Link>
                          </>
                        )}
                      </p>
                    </div>
                    {!item.readAt && (
                      <button type="button" className="button-quiet h-8 shrink-0" onClick={() => read.mutate(item.id)}>
                        {t.notifications.markRead}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )
          }
        </QueryView>
      </section>
      <section aria-labelledby="rules-heading" className="border-t border-rule py-6">
        <h2 id="rules-heading" className="font-serif text-xl font-semibold">
          {t.notifications.rules}
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted">{t.notifications.rulesLead}</p>
        <PreferencesEditorProvider>
          <Suspense fallback={<SkeletonLines count={4} />}>
            <NotificationsStep />
          </Suspense>
        </PreferencesEditorProvider>
      </section>
      <section aria-labelledby="my-rules-heading" className="border-t border-rule py-6">
        <h2 id="my-rules-heading" className="font-serif text-xl font-semibold">
          {t.alertRules.title}
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted">{t.alertRules.lead}</p>
        <AlertRules />
      </section>
    </div>
  );
}
