import type { ApiErrorCode, ApiErrorResponse } from '@pdf-insight/shared';

interface ErrorDefinition {
  readonly status: number;
  readonly retryable: boolean;
  readonly message: string;
}

/** HTTP status and retry semantics of every API error code (messages are for developers). */
// prettier-ignore
const ERROR_DEFINITIONS: Record<ApiErrorCode, ErrorDefinition> = {
  INVALID_REQUEST:        { status: 400, retryable: false, message: 'Request does not match the API contract' },
  UNSUPPORTED_MEDIA_TYPE: { status: 415, retryable: false, message: 'Content-Type must be application/json' },
  PAYLOAD_TOO_LARGE:      { status: 413, retryable: false, message: 'Request body is too large' },
  TEXT_TOO_SHORT:         { status: 422, retryable: false, message: 'Document contains too little text' },
  TEXT_TOO_LONG:          { status: 413, retryable: false, message: 'Document text exceeds the analysis limit' },
  ORIGIN_NOT_ALLOWED:     { status: 403, retryable: false, message: 'Origin is not allowed' },
  METHOD_NOT_ALLOWED:     { status: 405, retryable: false, message: 'Method not allowed' },
  NOT_FOUND:              { status: 404, retryable: false, message: 'Route not found' },
  RATE_LIMITED:           { status: 429, retryable: true,  message: 'Too many requests' },
  AI_NOT_CONFIGURED:      { status: 503, retryable: false, message: 'AI provider is not configured' },
  AI_INVALID_RESPONSE:    { status: 502, retryable: true,  message: 'AI returned an invalid response' },
  AI_UPSTREAM_ERROR:      { status: 502, retryable: true,  message: 'AI provider request failed' },
  INTERNAL_ERROR:         { status: 500, retryable: true,  message: 'Unexpected error' },
};

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  // The API returns JSON only: nothing may load from it, frame it or follow its links.
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
} as const;

export function jsonResponse(body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(BASE_HEADERS);
  new Headers(extraHeaders).forEach((value, name) => {
    headers.set(name, value);
  });
  return new Response(JSON.stringify(body), { status, headers });
}

interface ErrorResponseOptions {
  readonly headers?: HeadersInit;
  readonly retryAfterSeconds?: number;
}

export function errorResponse(code: ApiErrorCode, options: ErrorResponseOptions = {}): Response {
  const definition = ERROR_DEFINITIONS[code];
  const body: ApiErrorResponse = {
    error: {
      code,
      message: definition.message,
      retryable: definition.retryable,
      ...(options.retryAfterSeconds === undefined
        ? {}
        : { retryAfterSeconds: options.retryAfterSeconds }),
    },
  };
  const headers = new Headers(options.headers);
  if (options.retryAfterSeconds !== undefined) {
    headers.set('Retry-After', String(options.retryAfterSeconds));
  }
  return jsonResponse(body, definition.status, headers);
}

/** Returns a copy of the response with additional headers (e.g. CORS). */
export function withHeaders(response: Response, extraHeaders: Headers): Response {
  const copy = new Response(response.body, response);
  extraHeaders.forEach((value, name) => {
    copy.headers.set(name, value);
  });
  return copy;
}
