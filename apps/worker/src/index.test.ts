import { apiErrorResponseSchema, healthResponseSchema, LIMITS } from '@pdf-insight/shared';
import { createValidAnalyzeRequest } from '@pdf-insight/shared/testing';
import { describe, expect, it } from 'vitest';

import type { Env } from './env';
import worker from './index';

const APP_ORIGIN = 'https://demo.github.io';
const env: Env = { ALLOWED_ORIGINS: `http://localhost:5173, ${APP_ORIGIN}/` };

function call(path: string, init: RequestInit = {}): Promise<Response> {
  return worker.fetch(new Request(`https://api.example.com${path}`, init), env);
}

function postAnalyze(body: string, headers: Record<string, string> = {}): Promise<Response> {
  return call('/analyze', {
    method: 'POST',
    headers: { Origin: APP_ORIGIN, 'Content-Type': 'application/json', ...headers },
    body,
  });
}

async function errorCode(response: Response): Promise<string> {
  return apiErrorResponseSchema.parse(await response.json()).error.code;
}

describe('GET /health', () => {
  it('reports the service status', async () => {
    const response = await call('/health');
    expect(response.status).toBe(200);
    expect(healthResponseSchema.safeParse(await response.json()).success).toBe(true);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('rejects other methods', async () => {
    const response = await call('/health', { method: 'DELETE' });
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET');
  });
});

describe('CORS', () => {
  it('answers a preflight from the allowed origin', async () => {
    const response = await call('/analyze', { method: 'OPTIONS', headers: { Origin: APP_ORIGIN } });
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN);
    expect(response.headers.get('Vary')).toBe('Origin');
  });

  it('refuses an unknown origin without CORS headers', async () => {
    const response = await call('/analyze', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' },
    });
    expect(response.status).toBe(403);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(await errorCode(response)).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('adds CORS headers to responses for the allowed origin', async () => {
    const response = await call('/health', { headers: { Origin: APP_ORIGIN } });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN);
  });
});

describe('POST /analyze', () => {
  it('requires an allowed Origin', async () => {
    const response = await call('/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createValidAnalyzeRequest()),
    });
    expect(response.status).toBe(403);
  });

  it('requires a JSON content type', async () => {
    const response = await postAnalyze('{}', { 'Content-Type': 'text/plain' });
    expect(response.status).toBe(415);
    expect(await errorCode(response)).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('rejects malformed JSON', async () => {
    const response = await postAnalyze('{"fileName":');
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('INVALID_REQUEST');
  });

  it('rejects a body that breaks the contract', async () => {
    const response = await postAnalyze(JSON.stringify({ fileName: 'a.pdf' }));
    expect(await errorCode(response)).toBe('INVALID_REQUEST');
  });

  it('rejects a body larger than the limit, even without Content-Length', async () => {
    const response = await postAnalyze('x'.repeat(LIMITS.maxRequestBytes + 1));
    expect(response.status).toBe(413);
    expect(await errorCode(response)).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rejects a document with too little text', async () => {
    const request = { fileName: 'scan.pdf', pageCount: 1, pages: [{ pageNumber: 1, text: '  ' }] };
    const response = await postAnalyze(JSON.stringify(request));
    expect(response.status).toBe(422);
    expect(await errorCode(response)).toBe('TEXT_TOO_SHORT');
  });

  it('rejects a document whose text exceeds the limit', async () => {
    const half = 'a'.repeat(LIMITS.maxTextChars / 2 + 1);
    const request = {
      fileName: 'long.pdf',
      pageCount: 2,
      pages: [
        { pageNumber: 1, text: half },
        { pageNumber: 2, text: half },
      ],
    };
    const response = await postAnalyze(JSON.stringify(request));
    expect(await errorCode(response)).toBe('TEXT_TOO_LONG');
  });

  it('reports AI_NOT_CONFIGURED for a valid request when no provider key is set', async () => {
    const response = await postAnalyze(JSON.stringify(createValidAnalyzeRequest()));
    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('AI_NOT_CONFIGURED');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN);
  });
});

describe('unknown routes', () => {
  it('return 404', async () => {
    const response = await call('/admin');
    expect(response.status).toBe(404);
    expect(await errorCode(response)).toBe('NOT_FOUND');
  });
});
