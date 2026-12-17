import { describe, expect, it } from 'vitest';

import { buildPolicy } from './content-security-policy';

describe('buildPolicy', () => {
  it('allows only the API origin besides the app itself', () => {
    const policy = buildPolicy('https://pdf-insight-api.example.workers.dev/');
    expect(policy).toContain("connect-src 'self' https://pdf-insight-api.example.workers.dev;");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toContain('unsafe-inline');
    expect(policy).not.toContain("'unsafe-eval'");
  });

  it('skips a missing or invalid API URL', () => {
    expect(buildPolicy(undefined)).toContain("connect-src 'self';");
    expect(buildPolicy('not a url')).toContain("connect-src 'self';");
  });
});
