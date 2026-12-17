import { LIMITS, analyzeRequestSchema, totalTextLength } from '@pdf-insight/shared';

import { isJsonContentType, readJsonBody } from '../http/body';
import { errorResponse } from '../http/responses';

/**
 * POST /analyze – input pipeline: content type, size limit, JSON, contract, text length.
 * The LLM step (prompt, structured output, schema validation with one retry) is wired in
 * the next phase; until then a valid request is answered with AI_NOT_CONFIGURED.
 */
export async function handleAnalyze(request: Request): Promise<Response> {
  if (!isJsonContentType(request.headers.get('Content-Type'))) {
    return errorResponse('UNSUPPORTED_MEDIA_TYPE');
  }

  const body = await readJsonBody(request, LIMITS.maxRequestBytes);
  if (!body.ok) {
    return errorResponse(body.code);
  }

  const parsed = analyzeRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return errorResponse('INVALID_REQUEST');
  }

  const textLength = totalTextLength(parsed.data);
  if (textLength < LIMITS.minTextChars) {
    return errorResponse('TEXT_TOO_SHORT');
  }
  if (textLength > LIMITS.maxTextChars) {
    return errorResponse('TEXT_TOO_LONG');
  }

  return errorResponse('AI_NOT_CONFIGURED');
}
