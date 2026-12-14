import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { useI18n } from '../i18n/I18nProvider';

export type BriefingAudio = Awaited<ReturnType<typeof api.briefingAudio>>;

const POLL_MS = 5000;

/** The event's Estonian narration, polled while the server is still making it. */
export function useBriefingAudio(eventId: string) {
  return useQuery({
    queryKey: ['briefing-audio', eventId],
    queryFn: () => api.briefingAudio(eventId),
    staleTime: 10 * 60_000,
    retry: false,
    refetchInterval: (query) => (query.state.data?.reason === 'AUDIO_PENDING' ? POLL_MS : false),
  });
}

/**
 * Hosted Estonian narration (TartuNLP, University of Tartu). Plays only when the reader presses play; the page never
 * waits for it. When there is no audio the reason is said in one line and the captions carry on as text.
 */
export function HostedAudio({ audio }: { audio: BriefingAudio | undefined }) {
  const { t, lang } = useI18n();
  if (!audio) return null;
  const ready = audio.available && audio.audio;
  return (
    <div className="mt-4 border-t border-rule pt-3 text-sm">
      <p className="font-medium">{t.world.audioTitle}</p>
      {ready && audio.audio ? (
        <audio controls preload="none" src={audio.audio.url} className="mt-2 w-full" lang="et">
          {t.world.audioUnsupported}
        </audio>
      ) : (
        <p className="mt-1 text-muted" role="status">
          {audio.reason === 'AUDIO_PENDING' ? t.world.audioPending : t.world.audioUnavailable}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        {audio.notice[lang]}{' '}
        <a href="https://tartunlp.ai/" target="_blank" rel="noreferrer" className="underline">
          {t.world.audioCredit}
        </a>
      </p>
    </div>
  );
}
