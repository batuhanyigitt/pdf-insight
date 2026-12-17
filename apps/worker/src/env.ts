/** Minimal shape of the Workers AI binding used by this Worker. */
export interface WorkersAiBinding {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
}

/** Bindings available to the Worker (wrangler.jsonc `vars`, bindings and secrets). */
export interface Env {
  /** Comma-separated list of origins allowed to call the API from a browser. */
  readonly ALLOWED_ORIGINS: string;
  /** `gemini` (recommended), `openai` (any OpenAI-compatible API) or `workers-ai`. */
  readonly LLM_PROVIDER?: string;
  /** Model identifier; each provider has a sensible default. */
  readonly LLM_MODEL?: string;
  /** Base URL for the `openai` provider, e.g. https://api.mistral.ai/v1. */
  readonly LLM_BASE_URL?: string;
  /** Characters of document text per LLM call; longer documents are split into parts (F-08). */
  readonly LLM_MAX_CHARS_PER_CALL?: string;
  /** Secret: API key of the LLM provider. Never sent to the browser, never committed. */
  readonly LLM_API_KEY?: string;
  /** Workers AI binding, only when LLM_PROVIDER is `workers-ai`. */
  readonly AI?: WorkersAiBinding;
  /** Rate limiter keyed by client IP. */
  readonly RATE_LIMITER_IP?: RateLimit;
  /** Rate limiter shared by all clients, protecting the LLM quota. */
  readonly RATE_LIMITER_GLOBAL?: RateLimit;
}
