/**
 * CORS restricted to an explicit allowlist (brief: "CORS ograniczony do domeny demo").
 * CORS only governs browsers; it is one layer of defence, not authentication.
 */

const ALLOWED_METHODS = 'GET, POST, OPTIONS';
const ALLOWED_HEADERS = 'Content-Type';
const PREFLIGHT_MAX_AGE_SECONDS = '86400';

export function parseAllowedOrigins(value: string | undefined): ReadonlySet<string> {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => normalizeOrigin(origin))
    .filter((origin) => origin.length > 0);
  return new Set(origins);
}

export function isOriginAllowed(origin: string, allowedOrigins: ReadonlySet<string>): boolean {
  return allowedOrigins.has(normalizeOrigin(origin));
}

export function corsHeaders(origin: string): Headers {
  return new Headers({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': ALLOWED_METHODS,
    'Access-Control-Allow-Headers': ALLOWED_HEADERS,
    'Access-Control-Max-Age': PREFLIGHT_MAX_AGE_SECONDS,
    Vary: 'Origin',
  });
}

function normalizeOrigin(origin: string): string {
  return origin.trim().toLowerCase().replace(/\/+$/, '');
}
