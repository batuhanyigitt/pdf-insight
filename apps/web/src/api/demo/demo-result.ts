import { SCHEMA_VERSION, type AnalysisResult } from '@pdf-insight/shared';

/**
 * Sample result used only in demo mode (`npm run dev:demo`) to review the interface before
 * the LLM integration exists. Modelled on the test contract from the recruitment brief.
 * Never included in production builds.
 */
export const DEMO_RESULT: AnalysisResult = {
  document: {
    fileName: 'umowa.pdf',
    pages: 12,
    language: 'pl',
    type: 'umowa',
    title: 'Umowa ramowa nr 14/2026 o wdrożenie i utrzymanie systemu CRM',
    date: '2026-03-12',
  },
  summary:
    'Umowa ramowa nr 14/2026 dotyczy wdrożenia i utrzymania systemu CRM w modelu SaaS dla Nordwave Logistics sp. z o.o. przez Kwadrat Software S.A. ' +
    'Wdrożenie przebiega w pięciu etapach od kwietnia do listopada 2026 roku, a uruchomienie produkcyjne zaplanowano na 12 października 2026 roku. ' +
    'Wynagrodzenie za wdrożenie wynosi 184 500,00 zł netto, a abonament za utrzymanie 12 300,00 zł netto miesięcznie. ' +
    'Umowa obowiązuje od 1 kwietnia 2026 roku do 31 marca 2028 roku i gwarantuje dostępność systemu na poziomie 99,5%.',
  keyPoints: [
    'Wdrożenie systemu CRM dla 120 użytkowników w pięciu etapach (E1–E5).',
    'Wynagrodzenie ryczałtowe 184 500,00 zł netto, czyli 226 935,00 zł brutto.',
    'Abonament za utrzymanie 12 300,00 zł netto miesięcznie od uruchomienia produkcyjnego.',
    'Zaliczka 30% wynagrodzenia płatna w terminie 14 dni od zawarcia umowy.',
    'Gwarantowana dostępność systemu 99,5% w skali miesiąca, z obniżką abonamentu za jej brak.',
    'Łączne kary umowne nie mogą przekroczyć 20% całkowitego wynagrodzenia netto.',
  ],
  entities: {
    organizations: ['Nordwave Logistics sp. z o.o.', 'Kwadrat Software S.A.'],
    people: [
      'Anna Kowalczyk',
      'Marek Zieliński',
      'Paweł Dąbrowski',
      'Tomasz Wiśniewski',
      'Julia Mazur',
      'Katarzyna Nowak',
      'Piotr Lewandowski',
      'Michał Kamiński',
      'Ewa Szymańska',
    ],
  },
  amounts: [
    { value: 184500, currency: 'PLN', context: 'wynagrodzenie za wdrożenie (netto)' },
    { value: 226935, currency: 'PLN', context: 'wynagrodzenie za wdrożenie (brutto)' },
    { value: 12300, currency: 'PLN', context: 'abonament miesięczny za utrzymanie (netto)' },
    { value: 55350, currency: 'PLN', context: 'zaliczka 30% wynagrodzenia (netto)' },
    { value: 8600, currency: 'EUR', context: 'roczne opłaty licencyjne za 4 instancje' },
    { value: 890, currency: 'USD', context: 'miesięczny koszt infrastruktury chmurowej' },
    { value: 60000, currency: 'PLN', context: 'roczny limit prac dodatkowych (netto)' },
    { value: 250000, currency: 'PLN', context: 'maksymalny budżet etapu wdrożenia (netto)' },
  ],
  dates: [
    { date: '2026-03-12', context: 'zawarcie umowy' },
    { date: '2026-03-29', context: 'termin płatności faktury zaliczkowej' },
    { date: '2026-04-01', context: 'początek obowiązywania umowy' },
    { date: '2026-04-02', context: 'spotkanie otwierające projekt' },
    { date: '2026-10-12', context: 'planowane uruchomienie produkcyjne (Go-live)' },
    { date: '2026-11-20', context: 'przegląd po wdrożeniu' },
    { date: '2028-03-31', context: 'koniec okresu obowiązywania umowy' },
  ],
  keywords: ['CRM', 'SaaS', 'wdrożenie', 'SLA', 'migracja danych', 'integracja ERP', 'hypercare'],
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
