import { API_ERROR_CODES, LIMITS } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';

import { CLIENT_ERROR_CODES } from '../api/errors';
import { DOCUMENT_ERROR_CODES } from '../lib/errors';
import { errorTitleKey, pl } from './pl';

describe('Polish error messages', () => {
  it('provides a nonempty message for every document, client and API failure', () => {
    for (const code of [...DOCUMENT_ERROR_CODES, ...CLIENT_ERROR_CODES, ...API_ERROR_CODES]) {
      expect(pl.errors[code].trim(), code).not.toBe('');
    }
  });

  it.each([
    ['FILE_NOT_PDF', 'file'],
    ['PDF_ENCRYPTED', 'document'],
    ['TEXT_TOO_SHORT', 'document'],
    ['TIMEOUT', 'connection'],
    ['ABORTED', 'cancelled'],
    ['AI_INVALID_RESPONSE', 'analysis'],
  ] as const)('groups %s under the %s heading', (code, heading) => {
    expect(errorTitleKey(code)).toBe(heading);
  });

  it('reports the same thresholds as the validators', () => {
    expect(pl.errors.FILE_TOO_LARGE).toContain(`${String(LIMITS.maxFileSizeBytes / 1024 ** 2)} MB`);
    expect(pl.errors.TEXT_TOO_SHORT).toContain(String(LIMITS.minTextChars));
    expect(pl.errors.PDF_TOO_MANY_PAGES).toContain(String(LIMITS.maxPages));
  });
});

describe('Polish document status', () => {
  it.each([
    [1, 'strona', 'pozycja'],
    [12, 'stron', 'pozycji'],
    [22, 'strony', 'pozycje'],
  ] as const)('uses the Polish forms for %i pages and amounts', (count, pages, amounts) => {
    expect(pl.document.pageCount(count)).toBe(`${String(count)} ${pages}`);
    expect(pl.results.amountCount(count)).toBe(`${String(count)} ${amounts}`);
  });

  it('numbers scans from one and never exceeds the total at completion', () => {
    expect(pl.processing.ocrProgress(0, 3)).toContain('1 z 3');
    expect(pl.processing.ocrProgress(3, 3)).toContain('3 z 3');
  });

  it('identifies affected pages in the injection warning', () => {
    expect(pl.results.promptInjection([4])).toContain('Na stronie 4 ');
    expect(pl.results.promptInjection([2, 4, 11])).toContain('Na stronach 2, 4 i 11 ');
  });
});
