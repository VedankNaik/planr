/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_ELECTRIC_URL: string;
  // Base URL for Electric sync shape proxy. Empty in dev (uses Vite proxy at /sync),
  // set to backend origin in production (e.g. https://api.planr.app).
  readonly VITE_SYNC_URL: string;
  readonly VITE_SENTRY_DSN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
