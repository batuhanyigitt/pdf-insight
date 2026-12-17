import type { z } from 'zod';

import { buildRetryNote } from '../analysis/prompt';
import type { LlmProvider } from './types';

/** The model answered twice, and both answers failed validation (brief: 1 retry, then error). */
export class InvalidAiResponseError extends Error {
  override readonly name = 'InvalidAiResponseError';
}

export interface ValidatedRequest<T> {
  readonly system: string;
  readonly user: string;
  readonly schemaName: string;
  readonly jsonSchema: Readonly<Record<string, unknown>>;
  readonly schema: z.ZodType<T>;
  /** Deterministic clean-up applied before validation. */
  readonly normalize?: (raw: unknown) => unknown;
  readonly maxOutputTokens: number;
  readonly signal?: AbortSignal;
}

export interface ValidatedResult<T> {
  readonly value: T;
  /** 1 when the first answer was valid, 2 after the retry. */
  readonly attempts: number;
}

/** Number of answers the model may give: the first one and exactly one retry. */
const MAX_ATTEMPTS = 2;

export async function generateValidated<T>(
  provider: LlmProvider,
  request: ValidatedRequest<T>,
): Promise<ValidatedResult<T>> {
  let problems: string[] = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const user = attempt === 1 ? request.user : `${request.user}\n${buildRetryNote(problems)}`;
    const text = await provider.generateJson({
      system: request.system,
      user,
      schemaName: request.schemaName,
      jsonSchema: request.jsonSchema,
      maxOutputTokens: request.maxOutputTokens,
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    });

    const parsedJson = parseJson(text);
    if (!parsedJson.ok) {
      problems = ['The answer was not valid JSON.'];
      continue;
    }
    const candidate =
      request.normalize === undefined ? parsedJson.value : request.normalize(parsedJson.value);
    const validated = request.schema.safeParse(candidate);
    if (validated.success) {
      return { value: validated.data, attempts: attempt };
    }
    problems = validated.error.issues.map(
      (issue) => `${issue.path.length > 0 ? issue.path.join('.') : '(root)'}: ${issue.message}`,
    );
  }

  throw new InvalidAiResponseError(`Invalid AI response after ${String(MAX_ATTEMPTS)} attempts`);
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  // Some models wrap JSON in a Markdown fence despite JSON mode.
  const unfenced = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  if (unfenced.length === 0) {
    return { ok: false };
  }
  try {
    const value: unknown = JSON.parse(unfenced);
    return { ok: true, value };
  } catch {
    return { ok: false };
  }
}
