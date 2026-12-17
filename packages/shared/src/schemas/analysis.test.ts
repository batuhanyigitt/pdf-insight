import { describe, expect, it } from 'vitest';

import { SCHEMA_VERSION } from '../constants';
import { createValidAnalysisResult } from '../testing';
import { analysisResultSchema } from './analysis';

function issuePaths(input: unknown): string[] {
  const result = analysisResultSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

describe('analysisResultSchema', () => {
  it('accepts the complete example result', () => {
    const result = analysisResultSchema.safeParse(createValidAnalysisResult());
    expect(result.success).toBe(true);
  });

  it('accepts missing information expressed as null and empty lists', () => {
    const input = createValidAnalysisResult();
    input.document.language = null;
    input.document.title = null;
    input.document.date = null;
    input.entities = { organizations: [], people: [] };
    input.amounts = [{ value: 100, currency: null, context: 'kwota bez waluty' }];
    input.dates = [];
    input.keywords = [];
    expect(analysisResultSchema.safeParse(input).success).toBe(true);
  });

  it('trims text values', () => {
    const input = createValidAnalysisResult();
    input.document.title = '  Umowa serwisowa  ';
    const parsed = analysisResultSchema.parse(input);
    expect(parsed.document.title).toBe('Umowa serwisowa');
  });

  it('strips fields that are not part of the contract', () => {
    const input = { ...createValidAnalysisResult(), injected: '<script>' };
    const parsed = analysisResultSchema.parse(input);
    expect(parsed).not.toHaveProperty('injected');
  });

  it.each([
    'document',
    'summary',
    'keyPoints',
    'entities',
    'amounts',
    'dates',
    'keywords',
    'meta',
  ] as const)('rejects a result without "%s"', (field) => {
    const input = Object.fromEntries(
      Object.entries(createValidAnalysisResult()).filter(([key]) => key !== field),
    );
    expect(issuePaths(input)).toContain(field);
  });

  describe('document', () => {
    it('rejects an unknown document type', () => {
      const input = { ...createValidAnalysisResult() };
      expect(issuePaths({ ...input, document: { ...input.document, type: 'contract' } })).toEqual([
        'document.type',
      ]);
    });

    it('rejects a non-ISO 639-1 language', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, document: { ...input.document, language: 'polski' } })).toEqual(
        ['document.language'],
      );
    });

    it('rejects a date in the Polish format', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, document: { ...input.document, date: '01.09.2026' } })).toEqual(
        ['document.date'],
      );
    });

    it('rejects a page count that is not a positive integer', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, document: { ...input.document, pages: 0 } })).toEqual([
        'document.pages',
      ]);
      expect(issuePaths({ ...input, document: { ...input.document, pages: 2.5 } })).toEqual([
        'document.pages',
      ]);
    });

    it('rejects an empty file name', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, document: { ...input.document, fileName: '   ' } })).toEqual([
        'document.fileName',
      ]);
    });
  });

  describe('summary', () => {
    it('rejects a single-sentence summary', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, summary: 'Umowa określa zasady współpracy.' })).toEqual([
        'summary',
      ]);
    });

    it('rejects a summary that certainly has more than five sentences', () => {
      const input = createValidAnalysisResult();
      const summary =
        'Zdanie pierwsze. Zdanie drugie. Zdanie trzecie. Zdanie czwarte. Zdanie piąte. Zdanie szóste.';
      expect(issuePaths({ ...input, summary })).toEqual(['summary']);
    });
  });

  describe('keyPoints', () => {
    it('rejects fewer than three key points', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, keyPoints: ['Jeden', 'Dwa'] })).toEqual(['keyPoints']);
    });

    it('rejects more than seven key points', () => {
      const input = createValidAnalysisResult();
      const keyPoints = Array.from({ length: 8 }, (_, index) => `Punkt ${String(index + 1)}`);
      expect(issuePaths({ ...input, keyPoints })).toEqual(['keyPoints']);
    });

    it('rejects an empty key point', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, keyPoints: ['Jeden', ' ', 'Trzy'] })).toEqual(['keyPoints.1']);
    });
  });

  describe('entities and keywords', () => {
    it('rejects duplicated organizations regardless of case', () => {
      const input = createValidAnalysisResult();
      const entities = {
        organizations: ['Przykład sp. z o.o.', 'PRZYKŁAD SP. Z O.O.'],
        people: [],
      };
      expect(issuePaths({ ...input, entities })).toEqual(['entities.organizations']);
    });

    it('rejects duplicated keywords', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, keywords: ['SLA', 'sla'] })).toEqual(['keywords']);
    });
  });

  describe('amounts', () => {
    it('rejects a currency that is not ISO 4217', () => {
      const input = createValidAnalysisResult();
      const amounts = [{ value: 12500, currency: 'zł', context: 'wynagrodzenie' }];
      expect(issuePaths({ ...input, amounts })).toEqual(['amounts.0.currency']);
    });

    it('rejects an amount given as a formatted string', () => {
      const input = createValidAnalysisResult();
      const amounts = [{ value: '12 500,00', currency: 'PLN', context: 'wynagrodzenie' }];
      expect(issuePaths({ ...input, amounts })).toEqual(['amounts.0.value']);
    });

    it('rejects an amount without context', () => {
      const input = createValidAnalysisResult();
      const amounts = [{ value: 12500, currency: 'PLN', context: '' }];
      expect(issuePaths({ ...input, amounts })).toEqual(['amounts.0.context']);
    });
  });

  describe('dates', () => {
    it('accepts month precision when the day is unknown', () => {
      const input = createValidAnalysisResult();
      input.dates = [{ date: '2027-01', context: 'start II etapu' }];
      expect(analysisResultSchema.safeParse(input).success).toBe(true);
    });

    it('rejects an impossible calendar date', () => {
      const input = createValidAnalysisResult();
      const dates = [{ date: '2026-02-30', context: 'termin' }];
      expect(issuePaths({ ...input, dates })).toEqual(['dates.0.date']);
    });
  });

  describe('meta', () => {
    it('rejects a different schema version', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, meta: { ...input.meta, schemaVersion: '0.9.0' } })).toEqual([
        'meta.schemaVersion',
      ]);
      expect(SCHEMA_VERSION).toBe('1.1.0');
    });

    it('rejects a timestamp that is not ISO 8601', () => {
      const input = createValidAnalysisResult();
      expect(issuePaths({ ...input, meta: { ...input.meta, generatedAt: '17.12.2026' } })).toEqual([
        'meta.generatedAt',
      ]);
    });
  });
});
