import type { WorkersAiBinding } from '../env';
import { LlmError, type GenerateJsonRequest, type LlmProvider } from './types';

/**
 * Cloudflare Workers AI through the `AI` binding: no API key at all, the free daily
 * allocation is shared with the Worker's account. JSON Mode constrains the output.
 */
export function createWorkersAiProvider(ai: WorkersAiBinding, model: string): LlmProvider {
  return {
    name: 'workers-ai',
    model,
    async generateJson(request: GenerateJsonRequest): Promise<string> {
      let result: unknown;
      try {
        result = await ai.run(model, {
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user },
          ],
          response_format: { type: 'json_schema', json_schema: request.jsonSchema },
          max_tokens: request.maxOutputTokens,
          temperature: 0,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        // The model could not satisfy the schema: treat it as an invalid answer (→ retry).
        if (/json mode couldn't be met/i.test(message)) {
          return '';
        }
        if (/capacity|rate|limit|neurons/i.test(message)) {
          throw new LlmError('rate_limited', 'workers ai limit');
        }
        throw new LlmError('unavailable', 'workers ai error');
      }

      const response =
        typeof result === 'object' && result !== null && 'response' in result
          ? result.response
          : undefined;
      if (typeof response === 'string') {
        return response;
      }
      return response === undefined ? '' : JSON.stringify(response);
    },
  };
}
