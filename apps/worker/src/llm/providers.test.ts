import { describe, expect, it, vi } from 'vitest';

import { EXTRACTION_JSON_SCHEMA } from '../analysis/extraction-schema';
import type { Env, WorkersAiBinding } from '../env';
import { resolveLlm } from './config';
import { createGeminiProvider } from './gemini';
import { createOpenAiCompatibleProvider, withoutArrayBounds } from './openai-compatible';
import { LlmError, type GenerateJsonRequest } from './types';
import { createWorkersAiProvider } from './workers-ai';

const REQUEST: GenerateJsonRequest = {
  system: 'system prompt',
  user: 'document prompt',
  schemaName: 'document_extraction',
  jsonSchema: EXTRACTION_JSON_SCHEMA,
  maxOutputTokens: 2048,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function lastCall(fetchFn: ReturnType<typeof vi.fn<typeof fetch>>) {
  const [url, init] = fetchFn.mock.calls.at(-1) ?? [];
  if (typeof url !== 'string' || typeof init?.body !== 'string') {
    throw new Error('Expected a string URL and a JSON string body');
  }
  const body: unknown = JSON.parse(init.body);
  return { url, init, body };
}

describe('Gemini provider', () => {
  it('sends the key in a header and the schema as responseJsonSchema', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        json({
          candidates: [
            { content: { parts: [{ text: '{"a":' }, { text: '1}' }] }, finishReason: 'STOP' },
          ],
        }),
      );
    const provider = createGeminiProvider({ apiKey: 'test-key', model: 'gemini-test', fetchFn });

    const text = await provider.generateJson(REQUEST);

    expect(text).toBe('{"a":1}');
    const { url, init, body } = lastCall(fetchFn);
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent',
    );
    expect(url).not.toContain('test-key');
    expect(new Headers(init.headers).get('x-goog-api-key')).toBe('test-key');
    expect(body).toMatchObject({
      systemInstruction: { parts: [{ text: 'system prompt' }] },
      contents: [{ role: 'user', parts: [{ text: 'document prompt' }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema: EXTRACTION_JSON_SCHEMA,
      },
    });
  });

  it('skips thought parts', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        json({
          candidates: [
            { content: { parts: [{ text: 'thinking...', thought: true }, { text: '{}' }] } },
          ],
        }),
      );
    const provider = createGeminiProvider({ apiKey: 'k', model: 'm', fetchFn });
    expect(await provider.generateJson(REQUEST)).toBe('{}');
  });

  it.each([
    [401, 'auth'],
    [403, 'auth'],
    [429, 'rate_limited'],
    [400, 'bad_request'],
    [503, 'unavailable'],
  ] as const)('maps HTTP %i to %s', async (status, kind) => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(json({ error: { message: 'x' } }, status));
    const provider = createGeminiProvider({ apiKey: 'k', model: 'm', fetchFn });
    await expect(provider.generateJson(REQUEST)).rejects.toMatchObject({ kind });
  });

  it('reports a blocked prompt', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(json({ promptFeedback: { blockReason: 'SAFETY' } }));
    const provider = createGeminiProvider({ apiKey: 'k', model: 'm', fetchFn });
    await expect(provider.generateJson(REQUEST)).rejects.toMatchObject({ kind: 'blocked' });
  });

  it('maps a timeout', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new DOMException('timed out', 'TimeoutError'));
    const provider = createGeminiProvider({ apiKey: 'k', model: 'm', fetchFn });
    await expect(provider.generateJson(REQUEST)).rejects.toMatchObject({ kind: 'timeout' });
  });
});

describe('OpenAI-compatible provider', () => {
  it('uses a bearer token and a strict json_schema response format', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(json({ choices: [{ message: { content: '{"ok":true}' } }] }));
    const provider = createOpenAiCompatibleProvider({
      apiKey: 'sk-test',
      model: 'mistral-small-latest',
      baseUrl: 'https://api.mistral.ai/v1/',
      fetchFn,
    });

    expect(await provider.generateJson(REQUEST)).toBe('{"ok":true}');
    const { url, init, body } = lastCall(fetchFn);
    expect(url).toBe('https://api.mistral.ai/v1/chat/completions');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer sk-test');
    expect(body).toMatchObject({
      model: 'mistral-small-latest',
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'document_extraction', strict: true },
      },
    });
    expect(JSON.stringify(body)).not.toContain('minItems');
  });

  it('reports a refusal', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        json({ choices: [{ message: { content: null, refusal: 'I cannot help with that.' } }] }),
      );
    const provider = createOpenAiCompatibleProvider({
      apiKey: 'k',
      model: 'm',
      baseUrl: 'https://x.test/v1',
      fetchFn,
    });
    await expect(provider.generateJson(REQUEST)).rejects.toBeInstanceOf(LlmError);
  });

  it('removes array bounds recursively', () => {
    expect(
      withoutArrayBounds({ type: 'array', minItems: 3, items: { maxItems: 2, type: 'array' } }),
    ).toEqual({
      type: 'array',
      items: { type: 'array' },
    });
  });
});

describe('Workers AI provider', () => {
  it('passes the schema as JSON Mode and serialises an object response', async () => {
    const run = vi.fn<WorkersAiBinding['run']>().mockResolvedValue({ response: { ok: true } });
    const provider = createWorkersAiProvider({ run }, '@cf/meta/llama-3.3-70b-instruct-fp8-fast');

    expect(await provider.generateJson(REQUEST)).toBe('{"ok":true}');
    expect(run.mock.calls[0]?.[1]).toMatchObject({
      response_format: { type: 'json_schema', json_schema: EXTRACTION_JSON_SCHEMA },
    });
  });

  it('turns "JSON Mode couldn\'t be met" into an empty (invalid) answer', async () => {
    const run = vi
      .fn<WorkersAiBinding['run']>()
      .mockRejectedValue(new Error("JSON Mode couldn't be met"));
    const provider = createWorkersAiProvider({ run }, 'model');
    expect(await provider.generateJson(REQUEST)).toBe('');
  });
});

describe('resolveLlm', () => {
  const base: Env = { ALLOWED_ORIGINS: '' };

  it('returns null without an API key', () => {
    expect(resolveLlm({ ...base, LLM_PROVIDER: 'gemini' })).toBeNull();
  });

  it('defaults to Gemini Flash-Lite', () => {
    const setup = resolveLlm({ ...base, LLM_API_KEY: 'k' });
    expect(setup?.provider.name).toBe('gemini');
    expect(setup?.provider.model).toBe('gemini-3.5-flash-lite');
  });

  it('requires a model and an https base URL for the OpenAI-compatible provider', () => {
    expect(resolveLlm({ ...base, LLM_PROVIDER: 'openai', LLM_API_KEY: 'k' })).toBeNull();
    expect(
      resolveLlm({
        ...base,
        LLM_PROVIDER: 'openai',
        LLM_API_KEY: 'k',
        LLM_MODEL: 'm',
        LLM_BASE_URL: 'http://x.test',
      }),
    ).toBeNull();
    expect(
      resolveLlm({ ...base, LLM_PROVIDER: 'openai', LLM_API_KEY: 'k', LLM_MODEL: 'm' })?.provider
        .name,
    ).toBe('openai-compatible');
  });

  it('uses the AI binding for Workers AI', () => {
    expect(resolveLlm({ ...base, LLM_PROVIDER: 'workers-ai' })).toBeNull();
    const setup = resolveLlm({ ...base, LLM_PROVIDER: 'workers-ai', AI: { run: vi.fn() } });
    expect(setup?.provider.name).toBe('workers-ai');
  });

  it('rejects an unknown provider', () => {
    expect(resolveLlm({ ...base, LLM_PROVIDER: 'something', LLM_API_KEY: 'k' })).toBeNull();
  });

  it('honours a custom chunk size', () => {
    expect(
      resolveLlm({ ...base, LLM_API_KEY: 'k', LLM_MAX_CHARS_PER_CALL: '20000' })?.maxCharsPerCall,
    ).toBe(20000);
  });
});
