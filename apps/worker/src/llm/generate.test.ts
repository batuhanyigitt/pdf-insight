import { describe, expect, it } from 'vitest';

import { EXTRACTION_JSON_SCHEMA, extractionSchema } from '../analysis/extraction-schema';
import { normalizeExtraction } from '../analysis/normalize';
import { FakeProvider, validExtraction } from '../test-support/fake-provider';
import { generateValidated, InvalidAiResponseError } from './generate';

function request() {
  return {
    system: 'system',
    user: 'document',
    schemaName: 'document_extraction',
    jsonSchema: EXTRACTION_JSON_SCHEMA,
    schema: extractionSchema,
    normalize: normalizeExtraction,
    maxOutputTokens: 1000,
  };
}

describe('generateValidated', () => {
  it('returns a valid first answer without retrying', async () => {
    const provider = new FakeProvider([validExtraction()]);
    const result = await generateValidated(provider, request());
    expect(result.attempts).toBe(1);
    expect(result.value.type).toBe('umowa');
    expect(provider.requests).toHaveLength(1);
  });

  it('retries exactly once with the validation problems when the answer is invalid', async () => {
    const provider = new FakeProvider([
      validExtraction({ summarySentences: ['Za krótko.'] }),
      validExtraction(),
    ]);
    const result = await generateValidated(provider, request());

    expect(result.attempts).toBe(2);
    expect(provider.requests).toHaveLength(2);
    expect(provider.requests[1]?.user).toContain('rejected by validation');
    expect(provider.requests[1]?.user).toContain('summarySentences');
  });

  it('retries after an answer that is not JSON', async () => {
    const provider = new FakeProvider(['Here is your summary: ...', validExtraction()]);
    const result = await generateValidated(provider, request());
    expect(result.attempts).toBe(2);
    expect(provider.requests[1]?.user).toContain('not valid JSON');
  });

  it('fails after the second invalid answer and never calls a third time', async () => {
    const provider = new FakeProvider([
      validExtraction({ type: 'contract-ish' }),
      validExtraction({ type: 'contract-ish' }),
      validExtraction(),
    ]);
    await expect(generateValidated(provider, request())).rejects.toBeInstanceOf(
      InvalidAiResponseError,
    );
    expect(provider.requests).toHaveLength(2);
  });

  it('accepts JSON wrapped in a Markdown fence', async () => {
    const provider = new FakeProvider([`\`\`\`json\n${JSON.stringify(validExtraction())}\n\`\`\``]);
    const result = await generateValidated(provider, request());
    expect(result.attempts).toBe(1);
  });

  it('does not retry provider failures (only invalid answers)', async () => {
    const provider = new FakeProvider([new Error('network down'), validExtraction()]);
    await expect(generateValidated(provider, request())).rejects.toThrow('network down');
    expect(provider.requests).toHaveLength(1);
  });
});
