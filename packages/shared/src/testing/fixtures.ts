import { SCHEMA_VERSION } from '../constants';
import type { AnalysisResult } from '../schemas/analysis';
import type { AnalyzeRequest } from '../schemas/api';

/**
 * A complete, valid result modelled on the example from the brief (section 04).
 * Returns a fresh copy on every call so tests can mutate it freely.
 */
export function createValidAnalysisResult(): AnalysisResult {
  return {
    document: {
      fileName: 'umowa.pdf',
      pages: 4,
      language: 'pl',
      type: 'umowa',
      title: 'Umowa serwisowa',
      date: '2026-09-01',
    },
    summary:
      'Umowa określa zasady świadczenia usług serwisowych przez Przykład sp. z o.o. na rzecz Zamawiającego. ' +
      'Okres obowiązywania umowy wynosi 12 miesięcy. ' +
      'Wynagrodzenie wynosi 12 500,00 PLN i jest płatne do 1 października 2026 r.',
    keyPoints: [
      'Okres umowy 12 mies.',
      'Wynagrodzenie 12 500,00 PLN',
      'Termin płatności: 1 października 2026 r.',
    ],
    entities: {
      organizations: ['Przykład sp. z o.o.'],
      people: [],
    },
    amounts: [{ value: 12500, currency: 'PLN', context: 'wynagrodzenie' }],
    dates: [{ date: '2026-10-01', context: 'termin płatności' }],
    keywords: ['serwis', 'SLA'],
    meta: {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: '2026-12-17T16:00:00.000Z',
      model: 'test-model',
      pagesWithoutText: [],
      truncated: false,
      ocrPages: [],
      promptInjection: { detected: false, pages: [] },
      chunks: 1,
    },
  };
}

/** A minimal valid request body for `POST /analyze`. */
export function createValidAnalyzeRequest(): AnalyzeRequest {
  return {
    fileName: 'umowa.pdf',
    pageCount: 2,
    pages: [
      {
        pageNumber: 1,
        text: 'Umowa serwisowa zawarta w dniu 1 września 2026 r. pomiędzy Przykład sp. z o.o. a Zamawiającym. '.repeat(
          4,
        ),
      },
      { pageNumber: 2, text: '' },
    ],
  };
}
