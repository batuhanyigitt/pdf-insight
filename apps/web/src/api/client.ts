import {
  API_ROUTES,
  analyzeResponseSchema,
  apiErrorResponseSchema,
  type AnalysisResult,
  type AnalyzeRequest,
} from '@pdf-insight/shared';

import { appConfig } from '../lib/config';
import { AnalysisError } from './errors';

/**
 * Upper bound for one analysis round trip, including the Worker's single AI retry and,
 * for long documents, the analysis in parts (F-08).
 */
export const DEFAULT_TIMEOUT_MS = 120_000;

export interface ApiClientOptions {
  readonly baseUrl: string | null;
  readonly fetchFn?: typeof fetch;
  readonly timeoutMs?: number;
}

export interface ApiClient {
  analyze(request: AnalyzeRequest, signal?: AbortSignal): Promise<AnalysisResult>;
}

export function createApiClient({
  baseUrl,
  fetchFn = (input, init) => fetch(input, init),
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: ApiClientOptions): ApiClient {
  async function analyze(request: AnalyzeRequest, signal?: AbortSignal): Promise<AnalysisResult> {
    if (baseUrl === null) {
      throw new AnalysisError('NOT_CONFIGURED', { retryable: false });
    }

    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
    const toTransportError = (cause: unknown): AnalysisError => {
      if (signal?.aborted) {
        return new AnalysisError('ABORTED', { retryable: true, cause });
      }
      if (timeoutSignal.aborted) {
        return new AnalysisError('TIMEOUT', { retryable: true, cause });
      }
      return new AnalysisError('NETWORK_ERROR', { retryable: true, cause });
    };

    let response: Response;
    let body: unknown;
    try {
      response = await fetchFn(`${baseUrl}${API_ROUTES.analyze}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(request),
        signal: combinedSignal,
      });
      body = await readJson(response);
    } catch (error) {
      throw toTransportError(error);
    }

    if (!response.ok) {
      const apiError = apiErrorResponseSchema.safeParse(body);
      if (apiError.success) {
        const { code, retryable, retryAfterSeconds } = apiError.data.error;
        throw new AnalysisError(code, { retryable, retryAfterSeconds });
      }
      throw new AnalysisError('INVALID_RESPONSE', { retryable: true });
    }

    // F-04: the result is validated against the shared schema before the UI can display it.
    const result = analyzeResponseSchema.safeParse(body);
    if (!result.success) {
      throw new AnalysisError('INVALID_RESPONSE', { retryable: true, cause: result.error });
    }
    return result.data;
  }

  return { analyze };
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return undefined;
  }
}

export const apiClient = createApiClient({ baseUrl: appConfig.apiBaseUrl });
