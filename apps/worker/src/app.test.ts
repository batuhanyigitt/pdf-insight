import { analysisResultSchema, apiErrorResponseSchema } from '@pdf-insight/shared';
import { describe, expect, it, vi } from 'vitest';

import { handleRequest } from './app';
import type { Env } from './env';
import { SYNTHETIC_CONTRACT_PAGES, validExtraction } from './test-support/fake-provider';

const ORIGIN = 'https://demo.github.io';

function geminiAnswer(payload: unknown): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        { content: { parts: [{ text: JSON.stringify(payload) }] }, finishReason: 'STOP' },
      ],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function analyzeRequest(): Request {
  return new Request('https://api.example.com/analyze', {
    method: 'POST',
    headers: {
      Origin: ORIGIN,
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.7',
    },
    body: JSON.stringify({ fileName: 'umowa.pdf', pageCount: 3, pages: SYNTHETIC_CONTRACT_PAGES }),
  });
}

function env(overrides: Partial<Env> = {}): Env {
  return { ALLOWED_ORIGINS: ORIGIN, LLM_PROVIDER: 'gemini', LLM_API_KEY: 'test-key', ...overrides };
}

async function errorCode(response: Response): Promise<string> {
  return apiErrorResponseSchema.parse(await response.json()).error.code;
}

describe('POST /analyze with a configured provider', () => {
  it('returns a validated result with CORS headers', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(geminiAnswer(validExtraction()));

    const response = await handleRequest(analyzeRequest(), env(), { fetchFn });

    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const result = analysisResultSchema.parse(await response.json());
    expect(result.meta.promptInjection.detected).toBe(true);
    expect(fetchFn).toHaveBeenCalledOnce();
  });

  it('never puts the API key into the response', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(geminiAnswer(validExtraction()));
    const response = await handleRequest(analyzeRequest(), env({ LLM_API_KEY: 'secret-key-123' }), {
      fetchFn,
    });
    expect(await response.text()).not.toContain('secret-key-123');
  });

  it('answers AI_INVALID_RESPONSE after two invalid answers', async () => {
    const invalid = validExtraction({ keyPoints: [] });
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(geminiAnswer(invalid))
      .mockResolvedValueOnce(geminiAnswer(invalid));

    const response = await handleRequest(analyzeRequest(), env(), { fetchFn });

    expect(response.status).toBe(502);
    expect(await errorCode(response)).toBe('AI_INVALID_RESPONSE');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('maps a rejected API key to AI_NOT_CONFIGURED', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('{"error":{}}', { status: 403 }));
    const response = await handleRequest(analyzeRequest(), env(), { fetchFn });
    expect(await errorCode(response)).toBe('AI_NOT_CONFIGURED');
  });

  it('maps an upstream outage to a retryable AI_UPSTREAM_ERROR', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response('busy', { status: 503 }));
    const response = await handleRequest(analyzeRequest(), env(), { fetchFn });
    const body = apiErrorResponseSchema.parse(await response.json());
    expect(body.error).toMatchObject({ code: 'AI_UPSTREAM_ERROR', retryable: true });
  });
});

describe('rate limiting', () => {
  it('rejects a client over the per-IP limit before reading the body', async () => {
    const limit = vi.fn<RateLimit['limit']>().mockResolvedValue({ success: false });
    const fetchFn = vi.fn<typeof fetch>();

    const response = await handleRequest(analyzeRequest(), env({ RATE_LIMITER_IP: { limit } }), {
      fetchFn,
    });

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(await errorCode(response)).toBe('RATE_LIMITED');
    expect(limit).toHaveBeenCalledWith({ key: 'ip:203.0.113.7' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('applies the global limit shared by all clients', async () => {
    const allow = vi.fn<RateLimit['limit']>().mockResolvedValue({ success: true });
    const deny = vi.fn<RateLimit['limit']>().mockResolvedValue({ success: false });

    const response = await handleRequest(
      analyzeRequest(),
      env({ RATE_LIMITER_IP: { limit: allow }, RATE_LIMITER_GLOBAL: { limit: deny } }),
    );

    expect(response.status).toBe(429);
    expect(deny).toHaveBeenCalledWith({ key: 'global' });
  });
});
