import type { ApiErrorCode } from '@pdf-insight/shared';

/** Errors detected in the browser, before or instead of an API error response. */
export const CLIENT_ERROR_CODES = [
  'NOT_CONFIGURED',
  'NETWORK_ERROR',
  'TIMEOUT',
  'ABORTED',
  'INVALID_RESPONSE',
] as const;

export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number];

export type AnalysisErrorCode = ApiErrorCode | ClientErrorCode;

interface AnalysisErrorOptions {
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number | undefined;
  readonly cause?: unknown;
}

/** The single error type the UI has to handle; `code` selects the Polish message. */
export class AnalysisError extends Error {
  override readonly name = 'AnalysisError';
  readonly code: AnalysisErrorCode;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | undefined;

  constructor(code: AnalysisErrorCode, options: AnalysisErrorOptions) {
    super(code, { cause: options.cause });
    this.code = code;
    this.retryable = options.retryable;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}
