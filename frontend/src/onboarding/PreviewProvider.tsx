import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../api/endpoints';
import type { PreviewResponse } from '../api/types';
import { usePreferencesEditor } from './PreferencesEditor';

const DELAY_MS = 300;

type Preview = { data: PreviewResponse | null; loading: boolean; failed: boolean };

const PreviewContext = createContext<Preview>({ data: null, loading: false, failed: false });

/**
 * `POST /onboarding/preview` for the current draft, ~300 ms after the last change. The server reads
 * only cached real data and saves nothing; an earlier request is aborted when a newer one starts.
 */
export function PreviewProvider({ children }: { children: ReactNode }) {
  const { sections } = usePreferencesEditor();
  const [preview, setPreview] = useState<Preview>({ data: null, loading: true, failed: false });

  useEffect(() => {
    if (!sections) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setPreview((current) => ({ ...current, loading: true }));
      api
        .preview(sections, controller.signal)
        .then((data) => setPreview({ data, loading: false, failed: false }))
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          setPreview((current) => ({ ...current, loading: false, failed: true }));
        });
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [sections]);

  return <PreviewContext.Provider value={preview}>{children}</PreviewContext.Provider>;
}

export const usePreview = () => useContext(PreviewContext);
