import { describe, expect, it } from 'vitest';

import {
  formatAmount,
  formatFileSize,
  formatIsoDate,
  formatLanguage,
  formatList,
  formatSavedAt,
  pluralize,
} from './format';

/** Intl uses non-breaking spaces; compare with plain spaces. */
function plain(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, ' ');
}

describe('pluralize', () => {
  it.each([
    [1, 'strona'],
    [2, 'strony'],
    [4, 'strony'],
    [5, 'stron'],
    [12, 'stron'],
    [14, 'stron'],
    [22, 'strony'],
    [25, 'stron'],
    [0, 'stron'],
  ])('%i → %s', (count, expected) => {
    expect(pluralize(count, 'strona', 'strony', 'stron')).toBe(expected);
  });
});

describe('formatFileSize', () => {
  it('formats bytes, kilobytes and megabytes', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(568_912)).toBe('556 KB');
    expect(formatFileSize(1.25 * 1024 * 1024)).toBe('1,3 MB');
  });
});

describe('formatAmount', () => {
  it('formats amounts in their ISO 4217 currency', () => {
    expect(plain(formatAmount(184500, 'PLN'))).toBe('184 500,00 zł');
    expect(plain(formatAmount(8600, 'EUR'))).toBe('8600,00 €');
    expect(plain(formatAmount(890, 'USD'))).toBe('890,00 USD');
  });

  it('formats an amount without a currency', () => {
    expect(plain(formatAmount(12500.5, null))).toBe('12 500,50');
  });
});

describe('formatIsoDate', () => {
  it('formats day, month and year precision', () => {
    expect(formatIsoDate('2026-03-12')).toBe('12 marca 2026');
    expect(formatIsoDate('2027-04')).toBe('kwiecień 2027');
    expect(formatIsoDate('2027')).toBe('2027');
  });
});

describe('formatLanguage', () => {
  it('returns the Polish name of the language', () => {
    expect(formatLanguage('pl')).toBe('polski');
    expect(formatLanguage('en')).toBe('angielski');
    expect(formatLanguage(null)).toBeNull();
  });
});

describe('formatList', () => {
  it('joins items the Polish way', () => {
    expect(formatList([11])).toBe('11');
    expect(formatList([3, 11])).toBe('3 i 11');
    expect(formatList([1, 2, 5])).toBe('1, 2 i 5');
    expect(formatList([])).toBe('');
  });
});

describe('formatSavedAt', () => {
  it('formats a timestamp with the date and the time', () => {
    const text = formatSavedAt('2026-12-17T14:05:00.000Z');
    expect(text).toMatch(/2026/);
    expect(text).toMatch(/\d{2}:05/);
  });
});
