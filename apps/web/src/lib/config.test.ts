import { describe, expect, it } from 'vitest';

import {
  DEFAULT_REPOSITORY_URL,
  DEV_API_URL,
  resolveApiBaseUrl,
  resolveRepositoryUrl,
} from './config';

describe('resolveApiBaseUrl', () => {
  it('uses the configured URL without a trailing slash', () => {
    expect(resolveApiBaseUrl('https://api.example.com/', false)).toBe('https://api.example.com');
  });

  it('falls back to the local Worker in development', () => {
    expect(resolveApiBaseUrl(undefined, true)).toBe(DEV_API_URL);
    expect(resolveApiBaseUrl('  ', true)).toBe(DEV_API_URL);
  });

  it('returns null in production when the URL is missing', () => {
    expect(resolveApiBaseUrl(undefined, false)).toBeNull();
  });

  it.each(['not a url', 'ftp://api.example.com', 'javascript:alert(1)'])('rejects %s', (value) => {
    expect(resolveApiBaseUrl(value, false)).toBeNull();
  });
});

describe('resolveRepositoryUrl', () => {
  it('uses the GitHub repository passed by CI', () => {
    expect(resolveRepositoryUrl('https://github.com/batuhanyigitt/pdf-insight')).toBe(
      'https://github.com/batuhanyigitt/pdf-insight',
    );
  });

  it('falls back for missing or non-GitHub values', () => {
    expect(resolveRepositoryUrl(undefined)).toBe(DEFAULT_REPOSITORY_URL);
    expect(resolveRepositoryUrl('javascript:alert(1)')).toBe(DEFAULT_REPOSITORY_URL);
    expect(resolveRepositoryUrl('https://evil.example.com/x')).toBe(DEFAULT_REPOSITORY_URL);
  });
});
