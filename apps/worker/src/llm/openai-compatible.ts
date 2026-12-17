import { z } from 'zod';

import {
  LlmError,
  readErrorDetail,
  toTransportError,
  type GenerateJsonRequest,
  type LlmProvider,
} from './types';

const responseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
          refusal: z.string().nullable().optional(),
        }),
      }),
    )
    .min(1),
});

export interface OpenAiCompatibleOptions {
  readonly apiKey: string;
  readonly model: string;
  /** e.g. https://api.openai.com/v1, https://api.mistral.ai/v1, https://api.groq.com/openai/v1 */
  readonly baseUrl: string;
  readonly fetchFn?: typeof fetch;
}

/**
 * Any API that implements OpenAI chat completions with `response_format: json_schema`
 * (OpenAI, Mistral, Groq, OpenRouter and others).
 */
export function createOpenAiCompatibleProvider({
  apiKey,
  model,
  baseUrl,
  fetchFn = (input, init) => fetch(input, init),
}: OpenAiCompatibleOptions): LlmProvider {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  return {
    name: 'openai-compatible',
    model,
    async generateJson(request: GenerateJsonRequest): Promise<string> {
      let response: Response;
      try {
        response = await fetchFn(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: request.system },
              { role: 'user', content: request.user },
            ],
            response_format: {
              type: 'json_schema',
              json_schema: {
                name: request.schemaName,
                strict: true,
                schema: withoutArrayBounds(request.jsonSchema),
              },
            },
            temperature: 0,
            max_tokens: request.maxOutputTokens,
          }),
          ...(request.signal === undefined ? {} : { signal: request.signal }),
        });
      } catch (error) {
        throw toTransportError(error);
      }

      if (!response.ok) {
        throw LlmError.fromStatus(response.status, await readErrorDetail(response));
      }
      const parsed = responseSchema.safeParse(await response.json());
      if (!parsed.success) {
        throw new LlmError('unavailable', 'unexpected response shape');
      }
      const message = parsed.data.choices[0]?.message;
      if (typeof message?.refusal === 'string' && message.refusal.length > 0) {
        throw new LlmError('blocked', 'refusal');
      }
      return message?.content ?? '';
    },
  };
}

/**
 * Strict structured-output modes of some providers reject minItems/maxItems. The bounds are
 * enforced by Zod after generation anyway, so they are removed from the provider schema.
 */
export function withoutArrayBounds(schema: unknown): unknown {
  if (Array.isArray(schema)) {
    return schema.map(withoutArrayBounds);
  }
  if (typeof schema !== 'object' || schema === null) {
    return schema;
  }
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key]) => key !== 'minItems' && key !== 'maxItems')
      .map(([key, value]) => [key, withoutArrayBounds(value)]),
  );
}
