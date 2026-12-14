/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional API origin, e.g. `http://localhost:3001`. Empty means this page's origin. */
  readonly VITE_API_ORIGIN?: string;
  /** Set at build time: the API client version and build stamp (discards stale persisted data). */
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
