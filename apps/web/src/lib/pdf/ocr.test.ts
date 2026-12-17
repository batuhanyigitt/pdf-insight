import { describe, expect, it } from 'vitest';

import { cleanOcrText } from './ocr';

describe('cleanOcrText', () => {
  it('restores section signs that OCR read as dollar signs', () => {
    expect(cleanOcrText('$ 1. Strony postanawiają zmienić $ 5 ust. 2 Umowy')).toBe(
      '§ 1. Strony postanawiają zmienić § 5 ust. 2 Umowy',
    );
  });

  it('keeps real dollar amounts', () => {
    expect(cleanOcrText('Opłata $ 1,200.00 lub $5 miesięcznie, razem $ 12.50')).toBe(
      'Opłata $ 1,200.00 lub $5 miesięcznie, razem $ 12.50',
    );
  });

  it('normalises whitespace like the text layer', () => {
    expect(cleanOcrText('  Załącznik nr 5  \n\n\n\ndo Umowy  ')).not.toMatch(/\n{3,}/);
  });
});
