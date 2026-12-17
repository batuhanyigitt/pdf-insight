import { analysisResultSchema } from '@pdf-insight/shared';
import { createValidAnalysisResult } from '@pdf-insight/shared/testing';
import { describe, expect, it, vi } from 'vitest';

import { downloadJson, resultFileName, toPrettyJson } from './download';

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

describe('downloadJson', () => {
  it('exports the validated Unicode result as a readable JSON attachment', async () => {
    const result = createValidAnalysisResult();
    const fileName = resultFileName('Załącznik.pdf');
    let attachment: Promise<Response> | undefined;
    const link = {
      href: '',
      download: '',
      click() {
        attachment = fetch(this.href);
      },
      remove: vi.fn(),
    };
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
    vi.stubGlobal('window', { setTimeout });
    try {
      downloadJson(result, fileName);
      const response = await attachment;
      expect(link.download).toBe('Załącznik.insight.json');
      expect(response?.headers.get('Content-Type')).toBe('application/json');
      expect(analysisResultSchema.parse(await response?.json())).toEqual(result);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
