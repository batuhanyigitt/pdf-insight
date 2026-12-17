import { AnalysisError, type AnalysisErrorCode } from '../api/errors';

/** Problems with the selected file, found before anything is sent to the API. */
export const DOCUMENT_ERROR_CODES = [
  'FILE_EMPTY',
  'FILE_NOT_PDF',
  'FILE_TOO_LARGE',
  'PDF_ENCRYPTED',
  'PDF_INVALID',
  'PDF_TOO_MANY_PAGES',
  'PDF_NO_TEXT',
] as const;

export type DocumentErrorCode = (typeof DOCUMENT_ERROR_CODES)[number];

export type AppErrorCode = AnalysisErrorCode | DocumentErrorCode;

export interface AppError {
  readonly code: AppErrorCode;
  /** True when repeating the analysis of the same document may succeed. */
  readonly retryable: boolean;
}

export class DocumentError extends Error {
  override readonly name = 'DocumentError';
  readonly code: DocumentErrorCode;

  constructor(code: DocumentErrorCode, options?: { cause?: unknown }) {
    super(code, options);
    this.code = code;
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AnalysisError) {
    return { code: error.code, retryable: error.retryable };
  }
  if (error instanceof DocumentError) {
    return { code: error.code, retryable: false };
  }
  return { code: 'INTERNAL_ERROR', retryable: true };
}
