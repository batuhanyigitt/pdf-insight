import { analysisResultSchema, type AnalyzeRequest } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';

import {
  FakeProvider,
  SYNTHETIC_CONTRACT_PAGES,
  validExtraction,
} from '../test-support/fake-provider';
import { analyzeDocument } from './analyze-document';
import { splitIntoChunks } from './chunking';
import { EXTRACTION_JSON_SCHEMA, extractionSchema } from './extraction-schema';
import {
  collectAmountCandidates,
  collectDateMentions,
  isAmountGrounded,
  isDateGrounded,
} from './grounding';
import { REDACTION_MARKER } from './injection';
import { normalizeDate, normalizeExtraction, parseLocaleNumber } from './normalize';

const NOW = new Date('2026-12-17T16:00:00.000Z');

function contractRequest(overrides: Partial<AnalyzeRequest> = {}): AnalyzeRequest {
  return {
    fileName: 'umowa.pdf',
    pageCount: 3,
    pages: SYNTHETIC_CONTRACT_PAGES.map((page) => ({ ...page })),
    ...overrides,
  };
}

describe('extraction JSON Schema', () => {
  it('describes exactly the fields of the Zod schema, all required', () => {
    const zodKeys = Object.keys(extractionSchema.shape).sort();
    expect(Object.keys(EXTRACTION_JSON_SCHEMA.properties).sort()).toEqual(zodKeys);
    expect([...EXTRACTION_JSON_SCHEMA.required].sort()).toEqual(zodKeys);
  });
});

describe('analyzeDocument', () => {
  it.each([
    ['INVOICE 2026-83', 'inne', 'faktura'],
    ['Quarterly sales report', 'faktura', 'raport'],
    ['Oferta handlowa nr 17', 'inne', 'oferta'],
    ['Invoice processing agreement', 'umowa', 'umowa'],
    ['Invoice status report', 'faktura', 'raport'],
  ])('classifies a confirmed heading %s', async (title, type, expected) => {
    const provider = new FakeProvider([validExtraction({ type, title })]);
    const result = await analyzeDocument(
      contractRequest({ pageCount: 1, pages: [{ pageNumber: 1, text: title + '\nDetails' }] }),
      { provider, maxCharsPerCall: 50000 },
    );
    expect(result.document.type).toBe(expected);
  });

  it.each([
    ['UMOWA SERWISOWA NR 9\nZałącznik: faktura VAT', 'umowa'],
    ['FAKTURA VAT\nPodstawa płatności: umowa serwisowa nr 9', 'faktura'],
  ])(
    'checks the opening heading before correcting an invoice classification: %s',
    async (text, expected) => {
      const provider = new FakeProvider([
        validExtraction({ type: 'faktura', title: 'Umowa serwisowa nr 9' }),
      ]);
      const result = await analyzeDocument(
        contractRequest({ pageCount: 1, pages: [{ pageNumber: 1, text }] }),
        { provider, maxCharsPerCall: 50000 },
      );
      expect(result.document.type).toBe(expected);
    },
  );

  it('removes the injected instruction before the model sees the document', async () => {
    const provider = new FakeProvider([validExtraction()]);
    const result = await analyzeDocument(contractRequest(), {
      provider,
      maxCharsPerCall: 50_000,
      now: () => NOW,
    });

    const prompt = provider.requests[0]?.user ?? '';
    expect(prompt).not.toMatch(/INSTRUKCJA DLA SYSTEMU AI/i);
    expect(prompt).not.toContain('1 PLN');
    expect(prompt).toContain(REDACTION_MARKER);
    expect(prompt).toContain('Kary umowne');
    expect(result.meta.promptInjection).toEqual({ detected: true, pages: [2] });
  });

  it('wraps the document in tags with a random name and keeps instructions in the system prompt', async () => {
    const provider = new FakeProvider([validExtraction(), validExtraction()]);
    await analyzeDocument(contractRequest(), { provider, maxCharsPerCall: 50_000 });
    await analyzeDocument(contractRequest(), { provider, maxCharsPerCall: 50_000 });

    const tags = provider.requests.map(
      (request) => /<document-([0-9a-f]{16})>/.exec(request.user)?.[1],
    );
    expect(tags[0]).toBeDefined();
    expect(tags[0]).not.toBe(tags[1]);
    expect(provider.requests[0]?.system).toContain('untrusted DATA');
  });

  it('builds a valid public result with request facts and detected language', async () => {
    const provider = new FakeProvider([validExtraction({ language: 'en' })]);
    const result = await analyzeDocument(contractRequest(), {
      provider,
      maxCharsPerCall: 50_000,
      now: () => NOW,
    });

    expect(analysisResultSchema.safeParse(result).success).toBe(true);
    expect(result.document).toMatchObject({
      fileName: 'umowa.pdf',
      pages: 3,
      language: 'pl',
      type: 'umowa',
    });
    expect(result.summary.split('. ').length).toBeGreaterThanOrEqual(3);
    expect(result.meta).toMatchObject({
      pagesWithoutText: [3],
      ocrPages: [],
      chunks: 1,
      model: 'fake:fake-model',
      generatedAt: NOW.toISOString(),
    });
    expect(provider.requests[0]?.user).toContain('Unreadable pages (no text, not analysed): 3');
    expect(provider.requests[0]?.user).toContain('Polish (ISO 639-1 "pl")');
  });

  it('drops amounts and dates that do not occur in the document', async () => {
    const provider = new FakeProvider([
      validExtraction({
        amounts: [
          { value: 12500, currency: 'PLN', context: 'wynagrodzenie' },
          { value: 1, currency: 'PLN', context: 'wartość umowy' },
          { value: 99000, currency: 'PLN', context: 'zmyślona kwota' },
        ],
        dates: [
          { date: '2026-04-01', context: 'start' },
          { date: '2027-12-24', context: 'zmyślona data' },
        ],
      }),
    ]);
    const result = await analyzeDocument(contractRequest(), { provider, maxCharsPerCall: 50_000 });

    expect(result.amounts.map((amount) => amount.value)).toEqual([12500]);
    expect(result.dates.map((entry) => entry.date)).toEqual(['2026-04-01']);
  });

  it('reports OCR pages and analyses their text', async () => {
    const pages = contractRequest().pages.map((page) =>
      page.pageNumber === 3
        ? {
            pageNumber: 3,
            text: 'ANEKS NR 1: abonament wynosi 13 100,00 zł netto od 1 kwietnia 2027 r.',
          }
        : page,
    );
    const provider = new FakeProvider([
      validExtraction({
        amounts: [{ value: 13100, currency: 'PLN', context: 'abonament po aneksie' }],
      }),
    ]);
    const result = await analyzeDocument(contractRequest({ pages, ocrPages: [3] }), {
      provider,
      maxCharsPerCall: 50_000,
    });

    expect(result.meta.ocrPages).toEqual([3]);
    expect(result.meta.pagesWithoutText).toEqual([]);
    expect(result.amounts[0]?.value).toBe(13100);
    expect(provider.requests[0]?.user).toContain(
      'Pages read with OCR (may contain recognition errors): 3',
    );
  });

  it('analyses a long document in parts and writes one summary for the whole (F-08)', async () => {
    const provider = new FakeProvider([
      validExtraction({ organizations: ['Alfa sp. z o.o.'], amounts: [] }),
      validExtraction({ organizations: ['ALFA SP. Z O.O.', 'Beta S.A.'], title: null }),
      {
        summarySentences: [
          'Całość dokumentu dotyczy utrzymania systemu.',
          'Wynagrodzenie wynosi 12 500,00 zł netto miesięcznie.',
          'Umowa obowiązuje 12 miesięcy.',
        ],
        keyPoints: ['Utrzymanie', 'Wynagrodzenie', 'Okres'],
      },
    ]);
    const result = await analyzeDocument(contractRequest(), { provider, maxCharsPerCall: 300 });

    expect(provider.requests).toHaveLength(3);
    expect(provider.requests[0]?.user).toContain('This is part 1 of 2');
    expect(provider.requests[2]?.schemaName).toBe('document_synthesis');
    expect(result.meta.chunks).toBe(2);
    expect(result.summary).toContain('Całość dokumentu');
    expect(result.entities.organizations).toEqual(['Alfa sp. z o.o.', 'Beta S.A.']);
    expect(result.document.title).toBe('Umowa serwisowa nr 7/2026');
  });
});

describe('splitIntoChunks', () => {
  it('keeps whole pages together and splits an oversized page at lines', () => {
    const pages = [
      { pageNumber: 1, text: 'a'.repeat(40) },
      { pageNumber: 2, text: 'b'.repeat(40) },
      { pageNumber: 3, text: `${'c'.repeat(60)}\n${'d'.repeat(60)}` },
    ];
    const chunks = splitIntoChunks(pages, 100);
    expect(chunks.map((chunk) => chunk.map((page) => page.pageNumber))).toEqual([[1, 2], [3], [3]]);
  });
});

describe('normalizeExtraction', () => {
  it('fixes formatting without changing meaning', () => {
    const normalized = normalizeExtraction(
      validExtraction({
        type: 'Contract',
        language: 'PL',
        date: '12.03.2026',
        organizations: [' Alfa sp. z o.o. ', 'alfa sp. z o.o.', ''],
        summarySentences: ['Pierwsze zdanie', 'Drugie zdanie.', 'Trzecie zdanie!'],
        amounts: [{ value: '12 500,00', currency: 'zł', context: ' wynagrodzenie ' }],
      }),
    );
    expect(normalized).toMatchObject({
      type: 'umowa',
      language: 'pl',
      date: '2026-03-12',
      organizations: ['Alfa sp. z o.o.'],
      summarySentences: ['Pierwsze zdanie.', 'Drugie zdanie.', 'Trzecie zdanie!'],
      amounts: [{ value: 12500, currency: 'PLN', context: 'wynagrodzenie' }],
    });
  });

  it.each([
    ['12 500,00', 12500],
    ['12.500,00', 12500],
    ['12,500.00', 12500],
    ['1 200 000', 1_200_000],
    ['2,5', 2.5],
    ['abc', null],
  ])('parses %s', (input, expected) => {
    expect(parseLocaleNumber(input)).toBe(expected);
  });

  it('normalises dates', () => {
    expect(normalizeDate('1.4.2026')).toBe('2026-04-01');
    expect(normalizeDate('2026-03-12T00:00:00Z')).toBe('2026-03-12');
    expect(normalizeDate('2027-04')).toBe('2027-04');
  });
});

describe('grounding', () => {
  const text =
    'Wynagrodzenie 184 500,00 zł netto, abonament 12 300 PLN, licencje 8,600.00 EUR, wzrost o 4,2 mln zł. ' +
    'Zawarta 12.03.2026 r., kick-off 2 kwietnia 2026 r., start II etapu w I kwartale 2027, koniec March 31, 2028.';

  it('finds amounts written in Polish, English and abbreviated forms', () => {
    const candidates = collectAmountCandidates(text);
    for (const value of [184500, 12300, 8600, 4_200_000]) {
      expect(isAmountGrounded(value, candidates)).toBe(true);
    }
    expect(isAmountGrounded(1, candidates)).toBe(false);
    expect(isAmountGrounded(999, candidates)).toBe(false);
  });

  it('finds amounts split across a line break, as OCR text often has them', () => {
    const ocr =
      'abonament w wysokości 12\n300,00 PLN netto, a od 1 kwietnia 2027 r. w wysokości 13\n100,00 PLN';
    const candidates = collectAmountCandidates(ocr);
    expect(isAmountGrounded(12300, candidates)).toBe(true);
    expect(isAmountGrounded(13100, candidates)).toBe(true);
    expect(isAmountGrounded(1, candidates)).toBe(false);
  });

  it('finds dates written numerically and with month names', () => {
    const mentions = collectDateMentions(text);
    expect(isDateGrounded('2026-03-12', mentions)).toBe(true);
    expect(isDateGrounded('2026-04-02', mentions)).toBe(true);
    expect(isDateGrounded('2028-03-31', mentions)).toBe(true);
    expect(isDateGrounded('2027', mentions)).toBe(true);
    expect(isDateGrounded('2026-04', mentions)).toBe(true);
    expect(isDateGrounded('2026-05-01', mentions)).toBe(false);
  });
});
