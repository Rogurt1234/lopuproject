// Latin and Latin Extended only (Estonian š, ž, õ, ä, ö, ü); at most three weights per family.
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-ext-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-ext-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-ext-600.css';
import '@fontsource/newsreader/latin-500.css';
import '@fontsource/newsreader/latin-ext-500.css';
import '@fontsource/newsreader/latin-600.css';
import '@fontsource/newsreader/latin-ext-600.css';
import './index.css';
import { HommikProvider } from '@hommik/api-client/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { hommik, shouldRetry } from './api/client';
import { AuthProvider } from './auth/AuthProvider';
import { PrefsProvider } from './prefs/PrefsProvider';
import { StreamProvider } from './stream/StreamProvider';
import { JustInProvider } from './world/JustIn';
import { applyMotionChoice, readMotionChoice } from './lib/motion';
import { applyMotionTokens } from './motion/tokens';
import { listenForInstall } from './lib/pwa';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, refetchOnWindowFocus: true },
  },
});

// Every read is account data, so the cache lives in memory only (API client README). Builds before 2026-12-05 kept a
// copy in IndexedDB; it is removed so one reader's data never outlives their session in this browser.
try {
  window.indexedDB?.deleteDatabase('keyval-store');
} catch {
  // Storage may be blocked; there is then nothing to remove.
}

applyMotionTokens();
applyMotionChoice(readMotionChoice(), false);
listenForInstall();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

document.documentElement.classList.add('site');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <HommikProvider client={hommik}>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <PrefsProvider>
              <StreamProvider>
                <JustInProvider>
                  <App />
                </JustInProvider>
              </StreamProvider>
            </PrefsProvider>
          </AuthProvider>
        </BrowserRouter>
      </HommikProvider>
    </QueryClientProvider>
  </StrictMode>,
);
