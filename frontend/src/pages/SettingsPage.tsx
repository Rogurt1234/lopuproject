import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { X } from 'lucide-react';
import { lazy, Suspense, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { keys, useNewsSources } from '../api/queries';
import type { NewsFilterKind } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { PageHeader } from '../components/PageHeader';
import { ErrorNote } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { useNewsFilters } from '../news/filters';
import { applicableSteps, ONBOARDING_PATH, readGuestDraft, type ScreenStep } from '../onboarding/model';
import { PreferencesEditorProvider, usePreferencesEditor } from '../onboarding/PreferencesEditor';
import { PreviewProvider } from '../onboarding/PreviewProvider';
import { categoryLabel } from '../world/category';
import { AccountData } from '../settings/AccountData';

// The same step components as /alusta, loaded with the settings page.
const steps = {
  location: lazy(() => import('../onboarding/steps/LocationStep').then((m) => ({ default: m.LocationStep }))),
  features: lazy(() => import('../onboarding/steps/FeaturesStep').then((m) => ({ default: m.FeaturesStep }))),
  news: lazy(() => import('../onboarding/steps/NewsStep').then((m) => ({ default: m.NewsStep }))),
  energy: lazy(() => import('../onboarding/steps/EnergyStep').then((m) => ({ default: m.EnergyStep }))),
  markets: lazy(() => import('../onboarding/steps/MarketsStep').then((m) => ({ default: m.MarketsStep }))),
  map: lazy(() => import('../onboarding/steps/MapStep').then((m) => ({ default: m.MapStep }))),
  notifications: lazy(() => import('../onboarding/steps/NotificationsStep').then((m) => ({ default: m.NotificationsStep }))),
  display: lazy(() => import('../onboarding/steps/DisplayStep').then((m) => ({ default: m.DisplayStep }))),
} satisfies Record<ScreenStep, unknown>;

export function SettingsPage() {
  return (
    <PreferencesEditorProvider>
      <PreviewProvider>
        <Settings />
      </PreviewProvider>
    </PreferencesEditorProvider>
  );
}

function Settings() {
  const { t } = useI18n();
  const { user } = useAuth();
  const editor = usePreferencesEditor();
  const sections = editor.sections;

  return (
    <div className="max-w-3xl">
      <ResumeLine />
      <PageHeader title={t.settings.title} lead={user ? undefined : t.settings.localOnly}>
        <SaveStatus />
      </PageHeader>
      {editor.loadError ? (
        <div className="py-6">
          <ErrorNote error={editor.loadError} onRetry={() => window.location.reload()} />
        </div>
      ) : !sections ? (
        <div className="py-6" role="status" aria-busy="true">
          <SkeletonLines count={8} />
        </div>
      ) : (
        <div className="divide-y divide-rule">
          {applicableSteps(sections.features.enabled).map((step) => {
            const Step = steps[step];
            return (
              <Section key={step} id={step} title={t.onboarding.steps[step]} lead={t.onboarding[step].lead}>
                <Suspense fallback={<SkeletonLines count={4} />}>
                  <Step />
                </Suspense>
              </Section>
            );
          })}
          <NewsFiltersSetting />
          <AccountData />
        </div>
      )}
    </div>
  );
}

/**
 * The only place an unfinished setup is mentioned: one quiet line here, never a popup elsewhere.
 * Signed in, the status comes with the user; a guest who has started is asked once. Opening
 * settings never starts or prompts onboarding.
 */
function ResumeLine() {
  const { t } = useI18n();
  const { user } = useAuth();
  // A guest who has started (a local working copy exists) has a status worth asking for.
  const guest = useQuery({ queryKey: keys.onboarding, queryFn: api.onboarding, enabled: !user && readGuestDraft() !== null, staleTime: Infinity });
  const status = user ? user.onboardingStatus : guest.data?.status;
  if (status !== 'in_progress') return null;
  return (
    <p className="border-b border-rule py-2 text-sm text-muted">
      {t.onboarding.resumeLine}{' '}
      <Link to={ONBOARDING_PATH} className="text-accent underline underline-offset-2">
        {t.onboarding.resumeLink}
      </Link>
    </p>
  );
}

function SaveStatus() {
  const { t } = useI18n();
  const { save, retry } = usePreferencesEditor();
  return (
    <p aria-live="polite" className={`text-sm ${save.status === 'error' ? 'text-dear' : 'text-muted'}`}>
      {save.status === 'saving' && t.settings.saving}
      {save.status === 'saved' && t.settings.saved}
      {save.status === 'error' && (
        <>
          {save.message ?? t.settings.saveFailed}{' '}
          <button type="button" className="underline" onClick={retry}>
            {t.onboarding.retry}
          </button>
        </>
      )}
    </p>
  );
}

function Section({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-4 py-8">
      <h2 id={`${id}-title`} className="font-serif text-2xl font-semibold">
        {title}
      </h2>
      {lead && <p className="mt-1 max-w-prose text-sm text-muted">{lead}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function NewsFiltersSetting() {
  const { t } = useI18n();
  const { filters, remove, isLocal } = useNewsFilters();
  const sources = useNewsSources();
  const label = (kind: NewsFilterKind, value: string) => {
    if (kind === 'source') return sources.data?.sources.find((item) => item.id === value)?.name ?? value;
    if (kind === 'category') return categoryLabel(value, t);
    return value;
  };
  return (
    <Section id="news-filters" title={t.settings.newsFilters} lead={isLocal ? t.news.filtersLocal : t.settings.newsFiltersHint}>
      {filters.length === 0 ? (
        <p className="text-sm text-muted">{t.settings.noNewsFilters}</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {filters.map((filter) => (
            <li key={filter.id} className="flex h-8 items-center gap-1 border border-rule pl-2.5 text-sm">
              <span className="text-muted">{t.settings.filterKinds[filter.kind]}:</span>
              <span className="font-medium">{label(filter.kind, filter.value)}</span>
              <button
                type="button"
                className="inline-flex size-7 items-center justify-center text-muted hover:text-ink"
                aria-label={t.settings.removeFilter(label(filter.kind, filter.value))}
                onClick={() => remove(filter.id)}
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
