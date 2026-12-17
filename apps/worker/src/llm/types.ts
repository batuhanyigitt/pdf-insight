export interface GenerateJsonRequest {
  readonly system: string;
  readonly user: string;
  /** Name of the schema, required by OpenAI-compatible APIs. */
  readonly schemaName: string;
  readonly jsonSchema: Readonly<Record<string, unknown>>;
  readonly maxOutputTokens: number;
  readonly signal?: AbortSignal;
}

/** One LLM provider behind a common interface; returns the raw JSON text of the answer. */
export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  generateJson(request: GenerateJsonRequest): Promise<string>;
}

export type LlmErrorKind =
  'auth' | 'rate_limited' | 'unavailable' | 'bad_request' | 'blocked' | 'timeout';

/** Failure of the provider itself (not an invalid answer, which is handled by the retry). */
export class LlmError extends Error {
  override readonly name = 'LlmError';
  readonly kind: LlmErrorKind;
  readonly status: number | null;

  constructor(kind: LlmErrorKind, detail: string, status: number | null = null) {
    super(`${kind}: ${detail}`);
    this.kind = kind;
    this.status = status;
  }

  static fromStatus(status: number, detail: string): LlmError {
    if (status === 401 || status === 403) {
      return new LlmError('auth', detail, status);
    }
    if (status === 429) {
      return new LlmError('rate_limited', detail, status);
    }
    if (status === 400 || status === 404 || status === 422) {
      return new LlmError('bad_request', detail, status);
    }
    return new LlmError('unavailable', detail, status);
  }
}

/** Maps a transport failure (network error, timeout) to an LlmError. */
export function toTransportError(error: unknown): LlmError {
  if (error instanceof LlmError) {
    return error;
  }
  const name = error instanceof Error ? error.name : '';
  if (name === 'TimeoutError' || name === 'AbortError') {
    return new LlmError('timeout', 'request timed out');
  }
  return new LlmError('unavailable', name || 'network error');
}

/** Short, content-free description of an error body for logs. */
export async function readErrorDetail(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 300);
  } catch {
    return '';
  }
}
