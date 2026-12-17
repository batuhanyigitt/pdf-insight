import { createValidAnalysisResult } from '@pdf-insight/shared/testing';
import { describe, expect, it } from 'vitest';

import { tokenizeJson } from './json-tokens';

describe('tokenizeJson', () => {
  it('classifies keys, strings, numbers and literals', () => {
    const tokens = tokenizeJson(
      '{"value": 12500.5, "currency": null, "ok": true, "context": "netto"}',
    );
    const kinds = tokens
      .filter((token) => token.kind !== 'space')
      .map((token) => `${token.kind}:${token.text}`);
    expect(kinds).toEqual([
      'punctuation:{',
      'key:"value"',
      'punctuation::',
      'number:12500.5',
      'punctuation:,',
      'key:"currency"',
      'punctuation::',
      'literal:null',
      'punctuation:,',
      'key:"ok"',
      'punctuation::',
      'literal:true',
      'punctuation:,',
      'key:"context"',
      'punctuation::',
      'string:"netto"',
      'punctuation:}',
    ]);
  });

  it('handles escaped quotes and markup inside strings as plain text', () => {
    const json = JSON.stringify({ text: 'Napis "cytat" <script>alert(1)</script>' });
    const strings = tokenizeJson(json).filter((token) => token.kind === 'string');
    expect(strings).toHaveLength(1);
    expect(strings[0]?.text).toContain('<script>');
  });

  it('reproduces the input exactly', () => {
    const json = JSON.stringify(createValidAnalysisResult(), null, 2);
    expect(
      tokenizeJson(json)
        .map((token) => token.text)
        .join(''),
    ).toBe(json);
  });
});
