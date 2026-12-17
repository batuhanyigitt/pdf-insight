import { describe, expect, it } from 'vitest';

import { DEV_API_URL, resolveApiBaseUrl } from './config';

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
