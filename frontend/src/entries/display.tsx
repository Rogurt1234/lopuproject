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
import '../index.css';
import { HommikProvider } from '@hommik/api-client/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { hommik, shouldRetry } from '../api/client';
import { DisplayRoot } from '../display/DisplayRoot';
import { applyMotionChoice, readMotionChoice } from '../lib/motion';
import { startImageCache } from '../display/imageCache';
import { applyMotionTokens } from '../motion/tokens';

/**
 * The wall display (/ekraan) on its own: setup screens, scenes, the corner QR. None of the website (navigation,
 * settings, registration, markets, the big map) is loaded here.
 */
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, refetchOnWindowFocus: false } },
});

applyMotionTokens();
startImageCache();
applyMotionChoice(readMotionChoice(), false);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <HommikProvider client={hommik}>
        <DisplayRoot />
      </HommikProvider>
    </QueryClientProvider>
  </StrictMode>,
);
