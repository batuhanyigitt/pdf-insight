import { describe, expect, it } from 'vitest';

import { resultFileName, toPrettyJson } from './download';

describe('resultFileName', () => {
  it('replaces the .pdf extension', () => {
    expect(resultFileName('Test_PDF_Insight_umowa_14-2026.pdf')).toBe(
      'Test_PDF_Insight_umowa_14-2026.insight.json',
    );
    expect(resultFileName('Faktura.PDF')).toBe('Faktura.insight.json');
  });

  it('keeps Polish letters and removes characters unsafe in file names', () => {
    expect(resultFileName('Umowa: zał. #3 / 2026.pdf')).toBe('Umowa_ zał. _3 _ 2026.insight.json');
  });

  it('falls back to a default name', () => {
    expect(resultFileName('.pdf')).toBe('dokument.insight.json');
  });
});

describe('toPrettyJson', () => {
  it('indents with two spaces and ends with a newline', () => {
    expect(toPrettyJson({ a: 1 })).toBe('{\n  "a": 1\n}\n');
  });
});
