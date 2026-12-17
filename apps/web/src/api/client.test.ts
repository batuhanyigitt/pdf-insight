import { createValidAnalysisResult, createValidAnalyzeRequest } from '@pdf-insight/shared/testing';
import { describe, expect, it, vi } from 'vitest';

import { createApiClient } from './client';
import { AnalysisError } from './errors';

const BASE_URL = 'https://api.example.com';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function captureError(promise: Promise<unknown>): Promise<AnalysisError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AnalysisError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected the promise to reject');
}

describe('createApiClient().analyze', () => {
  it('posts the request as JSON and returns the validated result', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(createValidAnalysisResult()));
    const client = createApiClient({ baseUrl: BASE_URL, fetchFn });

    const result = await client.analyze(createValidAnalyzeRequest());

    expect(result.document.type).toBe('umowa');
    expect(fetchFn).toHaveBeenCalledOnce();
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/analyze`);
    expect(init?.method).toBe('POST');
    if (typeof init?.body !== 'string') {
      throw new Error('Expected a JSON string body');
    }
    const sentBody: unknown = JSON.parse(init.body);
    expect(sentBody).toEqual(createValidAnalyzeRequest());
  });

  it('fails fast when the API URL is not configured', async () => {
    const fetchFn = vi.fn<typeof fetch>();
    const client = createApiClient({ baseUrl: null, fetchFn });

    const error = await captureError(client.analyze(createValidAnalyzeRequest()));

    expect(error.code).toBe('NOT_CONFIGURED');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('maps an API error response to its code', async () => {
    const body = {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests',
        retryable: true,
        retryAfterSeconds: 20,
      },
    };
    const client = createApiClient({
      baseUrl: BASE_URL,
      fetchFn: vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(body, 429)),
    });

    const error = await captureError(client.analyze(createValidAnalyzeRequest()));

    expect(error.code).toBe('RATE_LIMITED');
    expect(error.retryable).toBe(true);
    expect(error.retryAfterSeconds).toBe(20);
  });

  it('rejects a successful response that does not match the schema', async () => {
    const invalid = { ...createValidAnalysisResult(), summary: 'Za krótko.' };
    const client = createApiClient({
      baseUrl: BASE_URL,
      fetchFn: vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(invalid)),
    });

    const error = await captureError(client.analyze(createValidAnalyzeRequest()));

    expect(error.code).toBe('INVALID_RESPONSE');
  });

  it('treats a non-JSON error page as an invalid response', async () => {
    const client = createApiClient({
      baseUrl: BASE_URL,
      fetchFn: vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response('<h1>502</h1>', { status: 502 })),
    });

    const error = await captureError(client.analyze(createValidAnalyzeRequest()));

    expect(error.code).toBe('INVALID_RESPONSE');
  });

  it('reports a network failure', async () => {
    const client = createApiClient({
      baseUrl: BASE_URL,
      fetchFn: vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')),
    });

    const error = await captureError(client.analyze(createValidAnalyzeRequest()));

    expect(error.code).toBe('NETWORK_ERROR');
  });

  it('reports a timeout', async () => {
    const fetchFn = vi.fn<typeof fetch>((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });
    const client = createApiClient({ baseUrl: BASE_URL, fetchFn, timeoutMs: 10 });

    const error = await captureError(client.analyze(createValidAnalyzeRequest()));

    expect(error.code).toBe('TIMEOUT');
  });

  it('reports a cancellation by the user', async () => {
    const controller = new AbortController();
    controller.abort();
    const client = createApiClient({
      baseUrl: BASE_URL,
      fetchFn: vi.fn<typeof fetch>().mockRejectedValue(new DOMException('Aborted', 'AbortError')),
    });

    const error = await captureError(
      client.analyze(createValidAnalyzeRequest(), controller.signal),
    );

    expect(error.code).toBe('ABORTED');
  });
});
