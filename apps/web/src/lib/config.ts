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

/** Fallback for local builds; CI passes the repository it builds from (VITE_REPOSITORY_URL). */
export const DEFAULT_REPOSITORY_URL = 'https://github.com/batuhanyigitt/pdf-insight';

export function resolveRepositoryUrl(rawValue: string | undefined): string {
  const parsed = z
    .url({ protocol: /^https$/, hostname: /^github\.com$/ })
    .safeParse(rawValue?.trim());
  return parsed.success ? parsed.data : DEFAULT_REPOSITORY_URL;
}

export const appConfig = {
  apiBaseUrl: resolveApiBaseUrl(import.meta.env.VITE_API_URL, import.meta.env.DEV),
  repositoryUrl: resolveRepositoryUrl(import.meta.env.VITE_REPOSITORY_URL),
} as const;
