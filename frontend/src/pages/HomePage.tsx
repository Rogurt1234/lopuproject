import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { household } from '../api/household';
import { useAuth } from '../auth/AuthProvider';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { Lists } from '../household/Lists';
import { Notes, Parcels, Reminders } from '../household/Board';
import { Members } from '../household/People';
import { calendarApi } from '../api/calendars';
import { AgendaList } from '../calendar/AgendaList';
import { homeKeys, useErrorText, useHomeWrite } from '../household/common';
import { useI18n } from '../i18n/I18nProvider';
import { readStorage, writeStorage } from '../lib/storage';

const CHOSEN_KEY = 'hommik.household';

/**
 * /kodu: the household's shared space: today's agenda, shared lists, notes on the fridge door,
 * reminders that ring on the wall displays, parcel links, members, and calendar connections.
 */
export default function HomePage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const mine = useQuery({ queryKey: homeKeys.mine, queryFn: household.mine, enabled: Boolean(user) });
  const [chosen, setChosen] = useState(() => readStorage(CHOSEN_KEY, (value) => (typeof value === 'string' ? value : null)));

  if (!user) {
    return (
      <div className="max-w-2xl">
        <PageHeader title={t.home.title} lead={t.home.signIn} />
        <Link to="/login" state={{ from: '/kodu' }} className="button mt-6 inline-flex">
          {t.header.login}
        </Link>
      </div>
    );
  }

  return (
    <QueryView query={mine} skeleton={<SkeletonLines count={8} />}>
      {(data) => {
        const homes = data.households;
        const [firstHome] = homes;
        if (!firstHome) return <CreateHousehold first />;
        const home = homes.find((entry) => entry.id === chosen) ?? firstHome;
        return (
          <div>
            <PageHeader title={home.name} lead={t.home.lead}>
              {homes.length > 1 && (
                <label className="text-sm">
                  <span className="mb-1 block font-medium">{t.home.switch}</span>
                  <select
                    className="field"
                    value={home.id}
                    onChange={(event) => {
                      setChosen(event.target.value);
                      writeStorage(CHOSEN_KEY, event.target.value);
                    }}
                  >
                    {homes.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </PageHeader>
            <Space householdId={home.id} />
            <div className="grid gap-10 border-t border-rule py-8 lg:grid-cols-2">
              <Members home={home} />
            </div>
            {homes.filter((entry) => entry.role === 'owner').length < 3 && (
              <details className="border-t border-rule py-4 text-sm">
                <summary className="cursor-pointer text-muted">{t.home.another}</summary>
                <CreateHousehold />
              </details>
            )}
          </div>
        );
      }}
    </QueryView>
  );
}

function Space({ householdId }: { householdId: string }) {
  const space = useQuery({
    queryKey: homeKeys.space(householdId),
    queryFn: () => household.space(householdId),
    refetchInterval: 60_000,
  });
  return (
    <QueryView query={space} skeleton={<SkeletonLines count={10} />}>
      {(data) => (
        <div className="grid gap-10 py-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:divide-x lg:divide-rule">
          <div className="min-w-0 space-y-10">
            <Lists space={data} householdId={householdId} />
            <Notes space={data} householdId={householdId} />
          </div>
          <div className="min-w-0 space-y-10 lg:pl-10">
            <Today />
            <Reminders space={data} householdId={householdId} />
            <Parcels householdId={householdId} />
          </div>
        </div>
      )}
    </QueryView>
  );
}

/** Today and tomorrow from every calendar this account can see (the shared agenda list), and where to manage them. */
function Today() {
  const { t } = useI18n();
  const id = useId();
  const agenda = useQuery({ queryKey: [...homeKeys.agenda, 2], queryFn: () => calendarApi.agenda(2), staleTime: 5 * 60_000 });
  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.home.today}
      </h2>
      <div className="pt-3">
        <QueryView query={agenda} skeleton={<SkeletonLines count={3} />}>
          {(data) => <AgendaList agenda={data} />}
        </QueryView>
      </div>
      <Link to="/seaded/kalender" className="mt-3 inline-flex min-h-11 items-center text-sm text-accent underline">
        {t.calendar.title}
      </Link>
    </section>
  );
}

function CreateHousehold({ first = false }: { first?: boolean }) {
  const { t } = useI18n();
  const id = useId();
  const [name, setName] = useState('');
  const create = useHomeWrite((value: string) => household.create(value), [homeKeys.mine]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) await create.run(name.trim());
  };
  return (
    <div className={first ? 'max-w-2xl' : 'mt-3 max-w-md'}>
      {first && <PageHeader title={t.home.title} lead={t.home.createLead} />}
      <form onSubmit={(event) => void submit(event)} className="mt-6 flex flex-wrap items-end gap-2">
        <label htmlFor={`${id}-name`} className="w-full text-sm font-medium">
          {t.home.householdName}
        </label>
        <input
          id={`${id}-name`}
          className="field min-w-0 flex-1"
          value={name}
          maxLength={100}
          placeholder={t.home.householdPlaceholder}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="button" disabled={create.busy || !name.trim()}>
          {t.home.create}
        </button>
      </form>
      {create.error && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {create.error}
        </p>
      )}
    </div>
  );
}

/** A one-shot action on arrival (accepting an invite, finishing a calendar connection), run once. */
function useArrival(action: () => Promise<unknown>, enabled: boolean) {
  const errorText = useErrorText();
  const [state, setState] = useState<{ status: 'busy' | 'done' } | { status: 'error'; message: string; code?: string }>({
    status: 'busy',
  });
  const started = useRef(false);
  useEffect(() => {
    if (!enabled || started.current) return;
    started.current = true;
    action().then(
      () => setState({ status: 'done' }),
      (error: unknown) =>
        setState({ status: 'error', message: errorText(error), code: error instanceof ApiError ? error.code : undefined }),
    );
  }, [action, enabled, errorText]);
  return state;
}

/** /households/invite?token=…: the link from the invitation e-mail. */
export function InviteAcceptPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [accept] = useState(() => () => household.acceptInvite(token));
  const state = useArrival(accept, Boolean(user && token));
  useEffect(() => {
    if (state.status === 'done') navigate('/kodu', { replace: true });
  }, [state.status, navigate]);

  if (!user) {
    return (
      <div className="max-w-2xl">
        <PageHeader title={t.home.inviteTitle} lead={t.home.inviteSignIn} />
        <Link
          to="/login"
          state={{ from: `/households/invite?token=${encodeURIComponent(token)}` }}
          className="button mt-6 inline-flex"
        >
          {t.header.login}
        </Link>
      </div>
    );
  }
  return (
    <div className="max-w-2xl">
      <PageHeader title={t.home.inviteTitle} />
      <p role="status" className="py-6">
        {!token ? t.home.inviteMissing : state.status === 'error' ? state.message : t.home.joining}
      </p>
    </div>
  );
}

