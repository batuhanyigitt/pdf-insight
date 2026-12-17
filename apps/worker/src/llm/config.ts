import { z } from 'zod';

import type { Env } from '../env';
import { createGeminiProvider } from './gemini';
import { createOpenAiCompatibleProvider } from './openai-compatible';
import type { LlmProvider } from './types';
import { createWorkersAiProvider } from './workers-ai';

export const DEFAULT_MODELS = {
  gemini: 'gemini-3.5-flash-lite',
  'workers-ai': '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
} as const;

/** Characters of document text per call; above this the document is analysed in parts. */
const DEFAULT_MAX_CHARS: Record<z.infer<typeof providerSchema>, number> = {
  gemini: 150_000,
  openai: 60_000,
  // Llama 3.3 70B on Workers AI has a smaller context window.
  'workers-ai': 30_000,
};

const providerSchema = z.enum(['gemini', 'openai', 'workers-ai']);

export interface LlmSetup {
  readonly provider: LlmProvider;
  readonly maxCharsPerCall: number;
}

/**
 * Builds the configured provider, or returns null when the configuration is incomplete
 * (the API then answers AI_NOT_CONFIGURED instead of failing on every request).
 */
export function resolveLlm(env: Env, fetchFn?: typeof fetch): LlmSetup | null {
  const providerName = providerSchema.safeParse(env.LLM_PROVIDER ?? 'gemini');
  if (!providerName.success) {
    return null;
  }
  const configuredModel = env.LLM_MODEL?.trim();
  const model =
    configuredModel === undefined || configuredModel.length === 0 ? undefined : configuredModel;
  const apiKey = env.LLM_API_KEY?.trim();
  const maxChars = Number(env.LLM_MAX_CHARS_PER_CALL);
  const maxCharsPerCall =
    Number.isInteger(maxChars) && maxChars >= 5_000
      ? maxChars
      : DEFAULT_MAX_CHARS[providerName.data];
  const fetchOption = fetchFn === undefined ? {} : { fetchFn };

  switch (providerName.data) {
    case 'gemini':
      if (apiKey === undefined || apiKey.length === 0) {
        return null;
      }
      return {
        provider: createGeminiProvider({
          apiKey,
          model: model ?? DEFAULT_MODELS.gemini,
          ...fetchOption,
        }),
        maxCharsPerCall,
      };

    case 'openai': {
      const baseUrl = z
        .url({ protocol: /^https$/ })
        .safeParse(env.LLM_BASE_URL ?? 'https://api.openai.com/v1');
      if (apiKey === undefined || apiKey.length === 0 || model === undefined || !baseUrl.success) {
        return null;
      }
      return {
        provider: createOpenAiCompatibleProvider({
          apiKey,
          model,
          baseUrl: baseUrl.data,
          ...fetchOption,
        }),
        maxCharsPerCall,
      };
    }

    case 'workers-ai':
      if (env.AI === undefined) {
        return null;
      }
      return {
        provider: createWorkersAiProvider(env.AI, model ?? DEFAULT_MODELS['workers-ai']),
        maxCharsPerCall,
      };
  }
}
