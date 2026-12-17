import { z } from 'zod';

import { LIMITS, SCHEMA_VERSION, TEXT_LIMITS } from '../constants';
import { analysisResultSchema } from './analysis';
import { textSchema } from './primitives';

/** HTTP contract between the web app and the Worker. */

export const API_ROUTES = {
  health: '/health',
  analyze: '/analyze',
} as const;

/** Text of one PDF page as extracted in the browser; empty for pages without a text layer. */
export const pageTextSchema = z.object({
  pageNumber: z.int().min(1).max(LIMITS.maxPages),
  text: z.string().max(LIMITS.maxTextChars),
});

export const analyzeRequestSchema = z
  .object({
    fileName: textSchema(TEXT_LIMITS.fileName),
    pageCount: z.int().min(1).max(LIMITS.maxPages),
    pages: z.array(pageTextSchema).min(1).max(LIMITS.maxPages),
    /** Pages whose text comes from OCR in the browser instead of the PDF text layer. */
    ocrPages: z.array(z.int().min(1).max(LIMITS.maxPages)).max(LIMITS.maxPages).optional(),
  })
  .superRefine((request, context) => {
    const seen = new Set<number>();
    request.pages.forEach((page, index) => {
      if (page.pageNumber > request.pageCount) {
        context.addIssue({
          code: 'custom',
          message: 'pageNumber is greater than pageCount',
          path: ['pages', index, 'pageNumber'],
        });
      }
      if (seen.has(page.pageNumber)) {
        context.addIssue({
          code: 'custom',
          message: 'pageNumber is duplicated',
          path: ['pages', index, 'pageNumber'],
        });
      }
      seen.add(page.pageNumber);
    });
  });

export const analyzeResponseSchema = analysisResultSchema;

/** Total extracted text length, used for the TEXT_TOO_SHORT / TEXT_TOO_LONG checks. */
export function totalTextLength(request: Pick<AnalyzeRequest, 'pages'>): number {
  return request.pages.reduce((sum, page) => sum + page.text.trim().length, 0);
}

/**
 * Machine-readable error codes. The API never sends user-facing copy: the web app maps
 * each code to a Polish message, so wording lives in one place (the UI).
 */
export const API_ERROR_CODES = [
  'INVALID_REQUEST',
  'UNSUPPORTED_MEDIA_TYPE',
  'PAYLOAD_TOO_LARGE',
  'TEXT_TOO_SHORT',
  'TEXT_TOO_LONG',
  'ORIGIN_NOT_ALLOWED',
  'METHOD_NOT_ALLOWED',
  'NOT_FOUND',
  'RATE_LIMITED',
  'AI_NOT_CONFIGURED',
  'AI_INVALID_RESPONSE',
  'AI_UPSTREAM_ERROR',
  'INTERNAL_ERROR',
] as const;

export const apiErrorCodeSchema = z.enum(API_ERROR_CODES);

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    /** Short English description for developers; not shown to users. */
    message: z.string(),
    /** Whether repeating the same request may succeed. */
    retryable: z.boolean(),
    retryAfterSeconds: z.int().min(1).optional(),
  }),
});

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('pdf-insight-api'),
  schemaVersion: z.literal(SCHEMA_VERSION),
});

export type PageText = z.infer<typeof pageTextSchema>;
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
export type AnalyzeResponse = z.infer<typeof analyzeResponseSchema>;
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;
