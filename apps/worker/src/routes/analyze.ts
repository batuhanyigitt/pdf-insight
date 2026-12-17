import {
  LIMITS,
  analyzeRequestSchema,
  totalTextLength,
  type ApiErrorCode,
} from '@pdf-insight/shared';

import { analyzeDocument } from '../analysis/analyze-document';
import type { Env } from '../env';
import { isJsonContentType, readJsonBody } from '../http/body';
import { checkRateLimit } from '../http/rate-limit';
import { errorResponse, jsonResponse } from '../http/responses';
import { resolveLlm } from '../llm/config';
import { InvalidAiResponseError } from '../llm/generate';
import { LlmError } from '../llm/types';

export interface AnalyzeOptions {
  /** Injected in tests instead of the global fetch. */
  readonly fetchFn?: typeof fetch;
}

/**
 * POST /analyze: rate limit → content type → size limit → JSON → contract → text length
 * → configured LLM → analysis pipeline → validated result.
 */
export async function handleAnalyze(
  request: Request,
  env: Env,
  options: AnalyzeOptions = {},
): Promise<Response> {
  const limit = await checkRateLimit(request, env);
  if (!limit.allowed) {
    return errorResponse('RATE_LIMITED', { retryAfterSeconds: limit.retryAfterSeconds });
  }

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

  const llm = resolveLlm(env, options.fetchFn);
  if (llm === null) {
    return errorResponse('AI_NOT_CONFIGURED');
  }

  try {
    const result = await analyzeDocument(parsed.data, llm);
    return jsonResponse(result);
  } catch (error) {
    const code = toErrorCode(error);
    // Error kind and status only: never document text, prompts or keys.
    console.error('Analysis failed', {
      code,
      provider: llm.provider.name,
      kind:
        error instanceof LlmError ? error.kind : error instanceof Error ? error.name : typeof error,
      status: error instanceof LlmError ? error.status : null,
    });
    return errorResponse(code);
  }
}

function toErrorCode(error: unknown): ApiErrorCode {
  if (error instanceof InvalidAiResponseError) {
    return 'AI_INVALID_RESPONSE';
  }
  if (error instanceof LlmError) {
    switch (error.kind) {
      case 'auth':
        return 'AI_NOT_CONFIGURED';
      case 'blocked':
        return 'AI_INVALID_RESPONSE';
      case 'rate_limited':
      case 'unavailable':
      case 'bad_request':
      case 'timeout':
        return 'AI_UPSTREAM_ERROR';
    }
  }
  return 'INTERNAL_ERROR';
}
