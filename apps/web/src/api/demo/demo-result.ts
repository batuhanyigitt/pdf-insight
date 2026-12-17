import { SCHEMA_VERSION, type AnalysisResult } from '@pdf-insight/shared';

/**
 * Fictional sample result for demo mode (`npm run dev:demo`), used to review the interface
 * without an AI provider. It describes an invented document and is shown for any uploaded
 * file, so it can never be mistaken for a real analysis; it is not based on the test PDF.
 * Never included in production builds.
 */
export const DEMO_RESULT: AnalysisResult = {
  document: {
    fileName: 'przyklad.pdf',
    pages: 4,
    language: 'pl',
    type: 'umowa',
    title: 'Przykładowa umowa serwisowa nr 1/2026',
    date: '2026-09-01',
  },
  summary:
    'Przykładowa umowa serwisowa nr 1/2026 określa zasady utrzymania sieci komputerowej w biurze Przykład sp. z o.o. przez Wzór Serwis S.A. ' +
    'Wynagrodzenie wynosi 2 400,00 zł netto miesięcznie i jest płatne w terminie 14 dni od otrzymania faktury. ' +
    'Umowa obowiązuje przez 12 miesięcy od 1 października 2026 roku. ' +
    'Czas reakcji na awarię krytyczną wynosi 4 godziny w dni robocze.',
  keyPoints: [
    'Utrzymanie sieci komputerowej i stanowisk pracy w jednym biurze.',
    'Abonament 2 400,00 zł netto miesięcznie, płatny w terminie 14 dni.',
    'Czas reakcji na awarię krytyczną: 4 godziny w dni robocze.',
    'Okres obowiązywania 12 miesięcy z jednomiesięcznym okresem wypowiedzenia.',
  ],
  entities: {
    organizations: ['Przykład sp. z o.o.', 'Wzór Serwis S.A.'],
    people: ['Jan Przykładowy', 'Anna Wzorcowa'],
  },
  amounts: [
    { value: 2400, currency: 'PLN', context: 'abonament miesięczny (netto)' },
    { value: 2952, currency: 'PLN', context: 'abonament miesięczny (brutto)' },
    { value: 150, currency: 'PLN', context: 'stawka za godzinę prac dodatkowych (netto)' },
    { value: 600, currency: 'EUR', context: 'roczna licencja systemu monitoringu' },
  ],
  dates: [
    { date: '2026-09-01', context: 'zawarcie umowy' },
    { date: '2026-10-01', context: 'początek świadczenia usług' },
    { date: '2027-09-30', context: 'koniec okresu obowiązywania' },
  ],
  keywords: ['serwis IT', 'SLA', 'utrzymanie sieci', 'abonament'],
  meta: {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: '2026-12-17T16:00:00.000Z',
    model: 'demo',
    pagesWithoutText: [],
    truncated: false,
    ocrPages: [],
    promptInjection: { detected: false, pages: [] },
    chunks: 1,
  },
};
