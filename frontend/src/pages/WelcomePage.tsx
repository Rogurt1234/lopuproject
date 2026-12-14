import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/endpoints';
import { useI18n } from '../i18n/I18nProvider';
import { useResolvedDark } from '../lib/theme';

/** The product's own overview, captured in each theme (1440×900): the picture matches the visitor's theme. */
const SHOTS = { light: '/intro/overview-light.jpg', dark: '/intro/overview-dark.jpg', width: 1440, height: 900 } as const;

/**
 * What a signed-out visitor sees on every data page: every read needs a session, so instead of a page of failed
 * panels there is a short introduction, a large picture of the real overview and the way in. The header already
 * names the product, so the heading says what it does. If the feature list cannot load, the rest stands on its own.
 */
export default function WelcomePage() {
  const { t, lang } = useI18n();
  const dark = useResolvedDark();
  const intro = useQuery({
    queryKey: ['public-intro', lang],
    queryFn: () => api.intro(lang),
    staleTime: 60 * 60_000,
    retry: 1,
  });
  return (
    <div className="py-10 md:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight md:text-5xl">{t.welcome.title}</h1>
        <p className="mt-4 text-lg text-muted">{t.welcome.lead}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/registreeru" className="button">
            {t.auth.registerTitle}
          </Link>
          <Link to="/login" className="button-quiet h-11">
            {t.auth.loginTitle}
          </Link>
        </div>
      </div>

      <figure className="mx-auto mt-10 max-w-6xl md:mt-14">
        <div className="overflow-hidden rounded-xl border border-rule bg-sunken" style={{ aspectRatio: `${SHOTS.width} / ${SHOTS.height}` }}>
          {/* Only the active theme's picture is requested; it is the page's largest element, so it loads at once. */}
          <img key={dark ? 'dark' : 'light'} src={dark ? SHOTS.dark : SHOTS.light} width={SHOTS.width} height={SHOTS.height} alt={t.welcome.screenshotAlt} className="block h-full w-full" />
        </div>
      </figure>

      {intro.data && (
        <section aria-labelledby="welcome-features" className="mx-auto mt-12 max-w-6xl">
          <h2 id="welcome-features" className="sr-only">
            {t.welcome.features}
          </h2>
          <ol className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {intro.data.features.map((feature, index) => (
              <li key={feature} className="flex items-baseline gap-3 border-t border-rule pt-4">
                <span aria-hidden="true" className="w-5 shrink-0 font-serif text-xl tabular-nums text-faint">
                  {index + 1}
                </span>
                {feature}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
