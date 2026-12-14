import { useId, useState } from 'react';
import type { DigestChannel, PreferenceSections } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { useI18n } from '../../i18n/I18nProvider';
import { Check, Group, InlineNumber, Radios } from '../fields';
import { usePreferencesEditor } from '../PreferencesEditor';

type Level = 'off' | 'big' | 'important' | 'all';
/** Minimum event importance (0–100) behind each plain-language choice. */
const LEVELS: Record<Level, number | null> = { off: null, big: 85, important: 65, all: 0 };

function levelOf(value: number | null): Level {
  if (value === null) return 'off';
  if (value >= 85) return 'big';
  if (value >= 65) return 'important';
  return 'all';
}

export function NotificationsStep() {
  const { t } = useI18n();
  const id = useId();
  const { user } = useAuth();
  const { sections, change } = usePreferencesEditor();
  const [pushProblem, setPushProblem] = useState<'denied' | 'unsupported' | null>(null);
  if (!sections) return null;

  const notifications = sections.notifications;
  const set = (patch: Partial<PreferenceSections['notifications']>) => change('notifications', patch);
  const digest = (patch: Partial<PreferenceSections['notifications']['digest']>) =>
    set({ digest: { ...notifications.digest, ...patch } });

  /** Browser permission is asked only here, when push is chosen, never on page load. */
  const chooseChannel = async (channel: DigestChannel) => {
    setPushProblem(null);
    if (channel !== 'push') return digest({ channel });
    if (!('Notification' in window)) return setPushProblem('unsupported');
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted') return setPushProblem('denied');
    digest({ channel });
  };

  const time = (label: string, value: string, onChange: (value: string) => void, disabled = false) => (
    <input
      type="time"
      aria-label={label}
      className="field mx-1 inline-block h-8 w-28 px-2"
      value={value}
      disabled={disabled}
      onChange={(event) => event.target.value && onChange(event.target.value)}
    />
  );

  const below = notifications.electricityBelowCents;
  const above = notifications.electricityAboveCents;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Check checked={below !== null} onChange={(on) => set({ electricityBelowCents: on ? 5 : null })}>
          {t.onboarding.notifications.belowBefore}
          <InlineNumber
            label={t.onboarding.notifications.threshold}
            value={below}
            min={-1000}
            max={1000}
            disabled={below === null}
            onChange={(value) => set({ electricityBelowCents: value ?? 0 })}
          />
          {t.onboarding.notifications.centsAfter}
        </Check>
        <Check checked={above !== null} onChange={(on) => set({ electricityAboveCents: on ? 30 : null })}>
          {t.onboarding.notifications.aboveBefore}
          <InlineNumber
            label={t.onboarding.notifications.threshold}
            value={above}
            min={-1000}
            max={1000}
            disabled={above === null}
            onChange={(value) => set({ electricityAboveCents: value ?? 0 })}
          />
          {t.onboarding.notifications.centsAfter}
        </Check>
      </div>

      <Group title={t.onboarding.notifications.breaking}>
        <Radios
          name={`${id}-breaking`}
          value={levelOf(notifications.breakingMinImportance)}
          options={(['off', 'big', 'important', 'all'] as const).map((level) => ({
            value: level,
            label: t.onboarding.notifications.breakingLevels[level],
          }))}
          onChange={(level) => set({ breakingMinImportance: LEVELS[level] })}
        />
      </Group>

      <Group title={t.onboarding.notifications.quiet}>
        <p>
          {t.onboarding.notifications.quietSentence}
          {time(t.onboarding.notifications.quietFrom, notifications.quietHours.from, (from) =>
            set({ quietHours: { ...notifications.quietHours, from } }),
          )}
          –
          {time(t.onboarding.notifications.quietTo, notifications.quietHours.to, (to) =>
            set({ quietHours: { ...notifications.quietHours, to } }),
          )}
        </p>
      </Group>

      <Group title={t.onboarding.notifications.digest}>
        <Check checked={notifications.digest.enabled} onChange={(enabled) => digest({ enabled })}>
          {t.onboarding.notifications.digestOn}
          {time(t.onboarding.notifications.digestTime, notifications.digest.time, (value) => digest({ time: value }), !notifications.digest.enabled)}
        </Check>
        {notifications.digest.enabled && (
          <div className="mt-3 pl-6">
            <p className="mb-1.5 text-sm text-muted">{t.onboarding.notifications.channel}</p>
            <Radios
              name={`${id}-channel`}
              value={notifications.digest.channel}
              options={(['in-app', 'email', 'push'] as const)
                .filter((channel) => channel !== 'email' || user)
                .map((channel) => ({
                  value: channel,
                  label: t.onboarding.notifications.channels[channel],
                  hint: channel === 'email' && user?.emailVerificationRequired ? t.onboarding.notifications.emailNeedsVerify : undefined,
                }))}
              onChange={(channel) => void chooseChannel(channel)}
            />
            {pushProblem && (
              <p role="alert" className="mt-2 text-sm text-dear">
                {pushProblem === 'denied' ? t.onboarding.notifications.pushDenied : t.onboarding.notifications.pushUnsupported}
              </p>
            )}
          </div>
        )}
      </Group>
    </div>
  );
}
