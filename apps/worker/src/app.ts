import { API_ROUTES } from '@pdf-insight/shared';

import type { Env } from './env';
import { corsHeaders, isOriginAllowed, parseAllowedOrigins } from './http/cors';
import { errorResponse, withHeaders } from './http/responses';
import { handleAnalyze } from './routes/analyze';
import { handleHealth } from './routes/health';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handleRequest(request, env);
    } catch (error) {
      // Log the error type only: messages may echo parts of the request (document text).
      console.error('Unhandled error', error instanceof Error ? error.name : typeof error);
      return errorResponse('INTERNAL_ERROR');
    }
  },
} satisfies ExportedHandler<Env>;

async function handleRequest(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get('Origin');
  const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);

  if (origin !== null && !isOriginAllowed(origin, allowedOrigins)) {
    return errorResponse('ORIGIN_NOT_ALLOWED');
  }

  if (request.method === 'OPTIONS') {
    return origin === null
      ? errorResponse('ORIGIN_NOT_ALLOWED')
      : new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  const response = await route(request, origin !== null);
  return origin === null ? response : withHeaders(response, corsHeaders(origin));
}

async function route(request: Request, hasAllowedOrigin: boolean): Promise<Response> {
  const { pathname } = new URL(request.url);

  switch (pathname) {
    case API_ROUTES.health:
      return request.method === 'GET'
        ? handleHealth()
        : errorResponse('METHOD_NOT_ALLOWED', { headers: { Allow: 'GET' } });

    case API_ROUTES.analyze:
      if (request.method !== 'POST') {
        return errorResponse('METHOD_NOT_ALLOWED', { headers: { Allow: 'POST' } });
      }
      // Analysis is meant for the web app only; requests without an allowed Origin are refused.
      if (!hasAllowedOrigin) {
        return errorResponse('ORIGIN_NOT_ALLOWED');
      }
      return handleAnalyze(request);

    default:
      return errorResponse('NOT_FOUND');
  }
}
