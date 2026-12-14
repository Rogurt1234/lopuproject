import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { Connections, Loads } from '../automation/Connections';
import { Rules, Savings } from '../automation/Rules';
import { PageHeader } from '../components/PageHeader';
import { useI18n } from '../i18n/I18nProvider';

/**
 * /automaatika: connect Home Assistant or Shelly, switch loads by hand, and let rules run them in
 * the cheapest final-price hours. Nothing turns on unless the device-side failsafe is in place.
 */
export default function AutomationPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  if (!user) {
    return (
      <div className="max-w-2xl">
        <PageHeader title={t.automation.title} lead={t.automation.signIn} />
        <Link to="/login" state={{ from: '/automaatika' }} className="button mt-6 inline-flex">
          {t.header.login}
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-10 pb-10">
      <PageHeader title={t.automation.title} lead={t.automation.lead} />
      <Rules />
      <Savings />
      <Loads />
      <Connections />
      <p className="text-xs text-muted">{t.automation.safety}</p>
    </div>
  );
}
