import { z } from 'zod';

import {
  LlmError,
  readErrorDetail,
  toTransportError,
  type GenerateJsonRequest,
  type LlmProvider,
} from './types';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(z.object({ text: z.string().optional(), thought: z.boolean().optional() }))
              .optional(),
          })
          .optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
});

export interface GeminiOptions {
  readonly apiKey: string;
  readonly model: string;
  readonly fetchFn?: typeof fetch;
}

/** Google Gemini API (generateContent) with JSON Schema constrained output. */
export function createGeminiProvider({
  apiKey,
  model,
  fetchFn = (input, init) => fetch(input, init),
}: GeminiOptions): LlmProvider {
  return {
    name: 'gemini',
    model,
    async generateJson(request: GenerateJsonRequest): Promise<string> {
      let response: Response;
      try {
        response = await fetchFn(
          `${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: request.system }] },
              contents: [{ role: 'user', parts: [{ text: request.user }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                responseJsonSchema: request.jsonSchema,
                maxOutputTokens: request.maxOutputTokens,
              },
            }),
            ...(request.signal === undefined ? {} : { signal: request.signal }),
          },
        );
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
      const blockReason = parsed.data.promptFeedback?.blockReason;
      if (blockReason !== undefined) {
        throw new LlmError('blocked', blockReason);
      }
      const candidate = parsed.data.candidates?.[0];
      if (
        candidate?.finishReason === 'SAFETY' ||
        candidate?.finishReason === 'PROHIBITED_CONTENT'
      ) {
        throw new LlmError('blocked', candidate.finishReason);
      }
      // Thought summaries (if any) are skipped; only the answer parts form the JSON.
      return (candidate?.content?.parts ?? [])
        .filter((part) => part.thought !== true)
        .map((part) => part.text ?? '')
        .join('');
    },
  };
}
