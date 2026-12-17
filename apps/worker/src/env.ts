/** Bindings available to the Worker (wrangler.jsonc `vars` and secrets). */
export interface Env {
  /** Comma-separated list of origins allowed to call the API from a browser. */
  readonly ALLOWED_ORIGINS: string;
  /** Secret: API key of the LLM provider. Never exposed to the frontend. */
  readonly LLM_API_KEY?: string;
}
