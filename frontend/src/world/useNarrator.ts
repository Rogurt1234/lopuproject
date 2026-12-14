import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../api/types';

export type Narrator = {
  supported: boolean;
  /** Language the chosen voice speaks; null until voices have loaded or when none fits. */
  voiceLanguage: Language | null;
  speak: (sentences: string[], rate: number, onDone: () => void) => void;
  stop: () => void;
};

function pickVoice(voices: SpeechSynthesisVoice[], language: Language): SpeechSynthesisVoice | null {
  const byPrefix = (prefix: string) => voices.filter((voice) => voice.lang.toLowerCase().startsWith(prefix));
  if (language === 'et') {
    const estonian = byPrefix('et');
    if (estonian.length > 0) return estonian[0] ?? null;
  }
  const english = byPrefix('en');
  return english.find((voice) => voice.lang === 'en-GB') ?? english.find((voice) => voice.default) ?? english[0] ?? null;
}

/**
 * Web Speech narration. Sentences are spoken one utterance at a time (long utterances get cut
 * off in some browsers), and every call supersedes the previous one, so a cancelled utterance can
 * never advance the briefing.
 */
export function useNarrator(language: Language): Narrator {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const generation = useRef(0);

  useEffect(() => {
    if (!supported) return undefined;
    const load = () => setVoice(pickVoice(window.speechSynthesis.getVoices(), language));
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, [supported, language]);

  const stop = useCallback(() => {
    generation.current += 1;
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  const speak = useCallback(
    (sentences: string[], rate: number, onDone: () => void) => {
      stop();
      if (!supported || !voice) {
        onDone();
        return;
      }
      const mine = generation.current;
      const queue = sentences.filter((sentence) => sentence.trim().length > 0);
      const next = () => {
        if (mine !== generation.current) return;
        const text = queue.shift();
        if (text === undefined) {
          onDone();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = rate;
        utterance.onend = next;
        utterance.onerror = (event) => {
          if (event.error !== 'interrupted' && event.error !== 'canceled') next();
        };
        window.speechSynthesis.speak(utterance);
      };
      next();
    },
    [stop, supported, voice],
  );

  useEffect(() => stop, [stop]);

  const voiceLanguage: Language | null = voice ? (voice.lang.toLowerCase().startsWith('et') ? 'et' : 'en') : null;
  return { supported, voiceLanguage, speak, stop };
}
