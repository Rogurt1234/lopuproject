import { PageHeader } from '../components/PageHeader';
import { useI18n } from '../i18n/I18nProvider';
import { WeatherPanel } from '../panels/weather/WeatherPanel';
import { usePrefs } from '../prefs/PrefsProvider';

/** The weather module's detail view: now, the next hours, the week and the nature notes for the reader's city. */
export default function WeatherPage() {
  const { t } = useI18n();
  const { prefs } = usePrefs();
  if (!prefs) return null;
  return (
    <>
      <PageHeader title={t.overview.weatherPage} lead={t.overview.weatherLead(prefs.city.name)} />
      <div className="max-w-4xl py-6">
        <WeatherPanel city={prefs.city} />
      </div>
    </>
  );
}
