import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="py-16">
      <h1 className="font-serif text-3xl font-semibold">{t.notFound.title}</h1>
      <Link to="/" className="mt-4 inline-block text-accent underline">
        {t.notFound.back}
      </Link>
    </div>
  );
}
