import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Monitor } from 'lucide-react';
import { Link } from 'react-router-dom';
import { deviceApi } from '../api/devices';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { DEVICES_PATH, SETUP_CODE_PATH } from '../devices/paths';
import { useI18n } from '../i18n/I18nProvider';

/** /seaded/seadmed: the account's wall screens; each opens its full settings. */
export default function DevicesPage() {
  const { t, fmt } = useI18n();
  const devices = useQuery({ queryKey: ['my-devices'], queryFn: deviceApi.list });

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.devices.title} lead={t.devices.lead}>
        <Link to={SETUP_CODE_PATH} className="button-quiet">
          {t.devices.addDisplay}
        </Link>
      </PageHeader>
      <QueryView query={devices} skeleton={<SkeletonLines count={4} />}>
        {(data) =>
          data.devices.length === 0 ? (
            <p className="py-6 text-muted">{t.devices.none}</p>
          ) : (
            <ul className="divide-y divide-rule border-b border-rule">
              {data.devices.map((device) => (
                <li key={device.id}>
                  <Link to={`${DEVICES_PATH}/${device.id}`} className="flex min-h-16 items-center gap-4 py-3 hover:bg-sunken">
                    <Monitor aria-hidden="true" className="size-6 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        {device.name}
                        {device.room && device.room !== device.name && <span className="text-muted"> · {device.room}</span>}
                      </span>
                      <span className="block text-sm text-muted">
                        <span className={device.offline ? 'text-dear' : 'text-cheap'}>{device.offline ? t.devices.offline : t.devices.online}</span>
                        {device.lastSeenAt && <> · {t.devices.lastSeen(fmt.stamp(device.lastSeenAt))}</>}
                      </span>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </div>
  );
}
