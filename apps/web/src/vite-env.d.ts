/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Cloudflare Worker API, without a trailing slash. */
  readonly VITE_API_URL?: string;
  readonly VITE_REPOSITORY_URL?: string;
  /** "true" enables demo mode on the dev server (sample result, no AI call). */
  readonly VITE_DEMO_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
