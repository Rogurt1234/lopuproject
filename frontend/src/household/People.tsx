import { useQuery } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { household, type Household } from '../api/household';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { homeKeys, useHomeWrite } from './common';

/** Members, their displays, and (for the owner) invitations by e-mail. */
export function Members({ home }: { home: Household }) {
  const { t, fmt } = useI18n();
  const { user } = useAuth();
  const id = useId();
  const owner = home.role === 'owner';
  const detail = useQuery({ queryKey: homeKeys.detail(home.id), queryFn: () => household.detail(home.id) });
  const invites = useQuery({ queryKey: homeKeys.invites(home.id), queryFn: () => household.invites(home.id), enabled: owner });
  const [email, setEmail] = useState('');
  const keys = [homeKeys.detail(home.id), homeKeys.invites(home.id), homeKeys.mine];
  const invite = useHomeWrite((value: string) => household.invite(home.id, value), keys);
  const revoke = useHomeWrite((inviteId: string) => household.revokeInvite(home.id, inviteId), keys);
  const removeMember = useHomeWrite((userId: string) => household.removeMember(home.id, userId), keys);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (email.trim() && (await invite.run(email.trim()))) setEmail('');
  };

  const pending = invites.data?.invites.filter((entry) => entry.status === 'pending') ?? [];
  const error = invite.error ?? revoke.error ?? removeMember.error;

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.home.members}
      </h2>
      <ul className="divide-y divide-rule">
        {detail.data?.members.map((member) => (
          <li key={member.userId} className="flex items-baseline gap-3 py-2">
            <span className="min-w-0 flex-1">
              {member.displayName}
              {member.userId === user?.id && <span className="text-muted"> ({t.home.you})</span>}
              <span className="block text-xs text-muted">{member.role === 'owner' ? t.home.owner : t.home.member}</span>
            </span>
            {owner && member.role !== 'owner' && (
              <button
                type="button"
                className="text-sm text-muted underline-offset-2 hover:underline"
                onClick={() => void removeMember.run(member.userId)}
              >
                {t.home.removeMember}
              </button>
            )}
          </li>
        ))}
      </ul>
      {detail.data && detail.data.devices.length > 0 && (
        <p className="mt-2 text-sm text-muted">
          {t.home.displays}:{' '}
          {detail.data.devices.map((device) => (device.room ? `${device.name} (${device.room})` : device.name)).join(', ')}
        </p>
      )}
      {owner && (
        <>
          {pending.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm">
              {pending.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="min-w-0 break-all">{entry.email}</span>
                  <span className="text-xs text-muted">
                    {entry.delivery === 'failed' ? t.home.inviteFailed : t.home.invitePending(fmt.stamp(entry.expiresAt))}
                  </span>
                  <button type="button" className="text-xs underline" onClick={() => void revoke.run(entry.id)}>
                    {t.home.revoke}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            onSubmit={(event) => void submit(event)}
            className="mt-3 flex flex-wrap items-end gap-2 border-t border-rule pt-3"
          >
            <label className="min-w-0 flex-1 text-sm">
              <span className="mb-1 block font-medium">{t.home.inviteLabel}</span>
              <input
                type="email"
                autoComplete="off"
                className="field"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <button type="submit" className="button-quiet" disabled={invite.busy || !email.includes('@')}>
              {t.home.invite}
            </button>
          </form>
          <p className="mt-1 text-xs text-muted">{t.home.inviteNote}</p>
        </>
      )}
      {!owner && user && (
        <button type="button" className="mt-3 text-sm text-muted underline" onClick={() => void removeMember.run(user.id)}>
          {t.home.leave}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {error}
        </p>
      )}
    </section>
  );
}
