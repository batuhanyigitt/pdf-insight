import { describe, expect, it } from 'vitest';

import { LIMITS } from '../constants';
import { createValidAnalyzeRequest } from '../testing';
import { analyzeRequestSchema, apiErrorResponseSchema, totalTextLength } from './api';

describe('analyzeRequestSchema', () => {
  it('accepts a valid request, including pages without text', () => {
    expect(analyzeRequestSchema.safeParse(createValidAnalyzeRequest()).success).toBe(true);
  });

  it('rejects a request without pages', () => {
    const request = { ...createValidAnalyzeRequest(), pages: [] };
    expect(analyzeRequestSchema.safeParse(request).success).toBe(false);
  });

  it('rejects a page number greater than the page count', () => {
    const request = createValidAnalyzeRequest();
    request.pages.push({ pageNumber: 3, text: 'tekst' });
    const result = analyzeRequestSchema.safeParse(request);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['pages', 2, 'pageNumber']);
  });

  it('rejects duplicated page numbers', () => {
    const request = createValidAnalyzeRequest();
    request.pages.push({ pageNumber: 1, text: 'tekst' });
    expect(analyzeRequestSchema.safeParse(request).success).toBe(false);
  });

  it('rejects a page whose text exceeds the limit', () => {
    const request = createValidAnalyzeRequest();
    request.pages[0] = { pageNumber: 1, text: 'a'.repeat(LIMITS.maxTextChars + 1) };
    expect(analyzeRequestSchema.safeParse(request).success).toBe(false);
  });
});

describe('totalTextLength', () => {
  it('sums trimmed text of all pages', () => {
    const pages = [
      { pageNumber: 1, text: '  abc  ' },
      { pageNumber: 2, text: '' },
      { pageNumber: 3, text: 'de' },
    ];
    expect(totalTextLength({ pages })).toBe(5);
  });
});

describe('apiErrorResponseSchema', () => {
  it('accepts a known error code', () => {
    const body = {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests',
        retryable: true,
        retryAfterSeconds: 30,
      },
    };
    expect(apiErrorResponseSchema.safeParse(body).success).toBe(true);
  });

  it('rejects an unknown error code', () => {
    const body = { error: { code: 'TEAPOT', message: 'nope', retryable: false } };
    expect(apiErrorResponseSchema.safeParse(body).success).toBe(false);
  });
});
