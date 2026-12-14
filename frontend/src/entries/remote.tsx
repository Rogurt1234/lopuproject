// Latin and Latin Extended only (Estonian š, ž, õ, ä, ö, ü); at most three weights per family.
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-ext-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-ext-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-ext-600.css';
import '@fontsource/newsreader/latin-600.css';
import '@fontsource/newsreader/latin-ext-600.css';
import '../index.css';
import { HommikProvider } from '@hommik/api-client/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { hommik, shouldRetry } from '../api/client';
import { applyMotionChoice, readMotionChoice } from '../lib/motion';
import { applyMotionTokens } from '../motion/tokens';
import { RemoteRoot } from '../remote/RemoteApp';

/**
 * The phone remote (/r/:token), opened by scanning the wall's corner code: its own small entry so it opens at once.
 * None of the website is loaded here.
 */
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: shouldRetry, refetchOnWindowFocus: true } } });

applyMotionTokens();
applyMotionChoice(readMotionChoice(), false);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <HommikProvider client={hommik}>
        <RemoteRoot />
      </HommikProvider>
    </QueryClientProvider>
  </StrictMode>,
);
