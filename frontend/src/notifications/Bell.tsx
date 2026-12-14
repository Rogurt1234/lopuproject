import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { v10, type NotificationItem } from '../api/v10';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useStreamFrame } from '../stream/StreamProvider';

export const NOTIFICATIONS_PATH = '/teavitused';
const POLL_MS = 60_000;
const TOAST_MS = 8000;

export type Extra = NotificationItem & { eventId?: string | null };

export function useNotifications() {
  const { user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['notifications'], queryFn: v10.notifications, enabled: Boolean(user), refetchInterval: POLL_MS });
  // The owner-private stream snapshot says when the unread count changed.
  useStreamFrame('notification.unread', () => void client.invalidateQueries({ queryKey: ['notifications'] }));
  return query;
}

/** The bell in the header: unread count, and a quiet toast when something new arrives. */
export function NotificationBell() {
  const { t } = useI18n();
  const { user } = useAuth();
  const notifications = useNotifications();
  const unread = notifications.data?.unreadCount ?? 0;
  const seen = useRef<Set<string> | null>(null);
  const [toast, setToast] = useState<Extra | null>(null);

  useEffect(() => {
    const items = notifications.data?.notifications;
    if (!items) return;
    if (seen.current === null) {
      // The first load is the current state, not news.
      seen.current = new Set(items.map((item) => item.id));
      return;
    }
    const fresh = items.find((item) => !item.readAt && !seen.current?.has(item.id));
    items.forEach((item) => seen.current?.add(item.id));
    if (fresh) setToast(fresh);
  }, [notifications.data]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!user) return null;
  return (
    <>
      <Link to={NOTIFICATIONS_PATH} className="relative inline-flex size-9 items-center justify-center rounded-md text-muted hover:bg-sunken hover:text-ink" aria-label={t.notifications.bell(unread)}>
        <Bell aria-hidden="true" className="size-4" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute right-0.5 top-0.5 min-w-[1rem] rounded-sm bg-breaking px-0.5 text-center text-[10px] font-semibold leading-4 text-on-breaking">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>
      {toast && <Toast item={toast} onClose={() => setToast(null)} />}
    </>
  );
}

/** Bottom corner, no motion beyond the shared slide-in; it closes by itself. */
function Toast({ item, onClose }: { item: Extra; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <div role="status" className="slide-in fixed bottom-4 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-rule bg-paper shadow-sm p-3 text-sm text-ink">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{item.title}</p>
          {item.body && <p className="mt-0.5 text-muted">{item.body}</p>}
          <p className="mt-1 flex gap-3">
            {item.eventId && (
              <Link to={`/maailm?sundmus=${encodeURIComponent(item.eventId)}`} className="text-accent underline" onClick={onClose}>
                {t.notifications.showOnMap}
              </Link>
            )}
            <Link to={NOTIFICATIONS_PATH} className="text-accent underline" onClick={onClose}>
              {t.notifications.all}
            </Link>
          </p>
        </div>
        <button type="button" className="p-0.5 text-muted hover:text-ink" aria-label={t.notifications.dismiss} onClick={onClose}>
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}

