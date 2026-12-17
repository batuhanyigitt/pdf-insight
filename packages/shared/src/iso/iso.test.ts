import { describe, expect, it } from 'vitest';

import { ISO_4217_CODES, ISO_639_1_CODES, isCurrencyCode, isIsoDate, isLanguageCode } from '.';

describe('isIsoDate', () => {
  it.each(['2026-09-01', '2024-02-29', '2000-02-29', '2026-12-31', '2027-04', '2026'])(
    'accepts %s',
    (value) => {
      expect(isIsoDate(value)).toBe(true);
    },
  );

  it.each([
    ['day 30 in February', '2026-02-30'],
    ['29 February in a common year', '2026-02-29'],
    ['29 February in a century year', '1900-02-29'],
    ['31 April', '2026-04-31'],
    ['month 13', '2026-13-01'],
    ['month 00', '2026-00'],
    ['day 00', '2026-01-00'],
    ['Polish format', '12.03.2026'],
    ['date with time', '2026-03-12T10:00:00Z'],
    ['missing zero padding', '2026-3-12'],
    ['year out of range', '0999-01-01'],
    ['empty string', ''],
  ])('rejects %s', (_label, value) => {
    expect(isIsoDate(value)).toBe(false);
  });
});

describe('isLanguageCode', () => {
  it('contains 183 unique lower-case ISO 639-1 codes', () => {
    expect(ISO_639_1_CODES).toHaveLength(183);
    expect(new Set(ISO_639_1_CODES).size).toBe(183);
    expect(ISO_639_1_CODES.every((code) => /^[a-z]{2}$/.test(code))).toBe(true);
  });

  it.each(['pl', 'en', 'de', 'tr', 'uk'])('accepts %s', (code) => {
    expect(isLanguageCode(code)).toBe(true);
  });

  it.each(['PL', 'pol', 'pl-PL', 'xx', 'bh', ''])('rejects %s', (code) => {
    expect(isLanguageCode(code)).toBe(false);
  });
});

describe('isCurrencyCode', () => {
  it('contains unique upper-case three-letter codes', () => {
    expect(new Set(ISO_4217_CODES).size).toBe(ISO_4217_CODES.length);
    expect(ISO_4217_CODES.every((code) => /^[A-Z]{3}$/.test(code))).toBe(true);
  });

  it.each(['PLN', 'EUR', 'USD', 'GBP', 'CHF', 'TRY', 'HRK', 'XAU'])('accepts %s', (code) => {
    expect(isCurrencyCode(code)).toBe(true);
  });

  it.each(['zł', 'pln', 'PLZ', 'EURO', '$', ''])('rejects %s', (code) => {
    expect(isCurrencyCode(code)).toBe(false);
  });
});
