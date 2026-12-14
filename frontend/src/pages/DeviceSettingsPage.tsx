import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { DEVICES_PATH } from '../devices/paths';
import { DeviceSettings } from '../devices/DeviceSettings';
import { useI18n } from '../i18n/I18nProvider';

/** /seaded/seadmed/:id */
export default function DeviceSettingsPage() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  return (
    <div>
      <PageHeader title={t.deviceSettings.title} lead={t.deviceSettings.lead} />
      <DeviceSettings key={id} deviceId={id} onGone={() => navigate(DEVICES_PATH, { replace: true })} />
    </div>
  );
}
