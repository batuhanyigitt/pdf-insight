import { z } from 'zod';

/** Address of `wrangler dev`, used when VITE_API_URL is not set during local development. */
export const DEV_API_URL = 'http://localhost:8787';

const apiUrlSchema = z.url({ protocol: /^https?$/ });

/**
 * Resolves the API base URL from the build-time environment.
 * Returns null when it is missing or invalid, so the UI can explain the problem
 * instead of crashing on start-up.
 */
export function resolveApiBaseUrl(
  rawValue: string | undefined,
  isDevelopment: boolean,
): string | null {
  const value = rawValue?.trim() ?? '';
  const candidate = value.length > 0 ? value : isDevelopment ? DEV_API_URL : null;
  if (candidate === null) {
    return null;
  }
  const parsed = apiUrlSchema.safeParse(candidate);
  return parsed.success ? parsed.data.replace(/\/+$/, '') : null;
}

export const appConfig = {
  apiBaseUrl: resolveApiBaseUrl(import.meta.env.VITE_API_URL, import.meta.env.DEV),
} as const;
