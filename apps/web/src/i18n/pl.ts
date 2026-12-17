import { LIMITS, SCHEMA_VERSION } from '@pdf-insight/shared';

import type { AppErrorCode } from '../lib/errors';
import { formatList, pluralize } from '../lib/format';

/**
 * All user-facing copy, in Polish. Components never hard-code text, so the wording is
 * reviewed in one place and stays consistent across the flow.
 */
export const pl = {
  app: {
    name: 'PDF Insight',
    skipToContent: 'Przejdź do treści',
    repository: 'Kod źródłowy',
    demoBanner:
      'Tryb demonstracyjny: wyniki są przykładowe i nie pochodzą z modelu AI. Odczyt i podgląd pliku działają normalnie.',
  },

  home: {
    title: 'Podsumowanie i dane z dokumentu PDF',
    lead: 'Wgraj umowę, fakturę, ofertę lub raport. PDF Insight przygotuje krótkie podsumowanie, wypisze kwoty, terminy, firmy i osoby, a całość zapisze w pliku JSON.',
    stepsTitle: 'Jak to działa',
    steps: [
      { title: 'Wgraj plik PDF', description: 'Dokument z warstwą tekstową, do 10 MB.' },
      {
        title: 'Odczyt tekstu',
        description:
          'Tekst jest odczytywany w Twojej przeglądarce. Sam plik nie jest nigdzie wysyłany.',
      },
      {
        title: 'Analiza AI',
        description: 'Model językowy przygotowuje podsumowanie i wyodrębnia dane.',
      },
      { title: 'Wynik', description: 'Przeglądasz wyniki i pobierasz plik JSON.' },
    ],
    privacyTitle: 'Przetwarzanie danych',
    privacy:
      'Odczytany tekst dokumentu trafia do zewnętrznego modelu AI wyłącznie w celu analizy. Nie przesyłaj dokumentów zawierających dane wrażliwe.',
  },

  dropzone: {
    title: 'Przeciągnij plik PDF tutaj',
    titleActive: 'Upuść plik, aby rozpocząć analizę',
    or: 'albo',
    choose: 'Wybierz plik z dysku',
    hint: 'PDF z warstwą tekstową, maks. 10 MB',
    autoStart: 'Analiza rozpocznie się zaraz po wybraniu pliku.',
  },

  workspace: {
    newFile: 'Analizuj inny plik',
    fileSize: 'Rozmiar pliku',
  },

  document: {
    title: 'Dokument',
    pageCount: (count: number) =>
      `${String(count)} ${pluralize(count, 'strona', 'strony', 'stron')}`,
    pageOf: (current: number, total: number) => `Strona ${String(current)} z ${String(total)}`,
    previousPage: 'Poprzednia strona',
    nextPage: 'Następna strona',
    tabs: { preview: 'Podgląd', text: 'Odczytany tekst' },
    tabsLabel: 'Widok dokumentu',
    previewLoading: 'Wczytywanie podglądu strony',
    previewError: 'Nie udało się wyświetlić podglądu tej strony.',
    previewAlt: (page: number) => `Podgląd strony ${String(page)} dokumentu`,
    pageWithoutText: 'Ta strona nie zawiera tekstu – prawdopodobnie jest skanem.',
    textPending: 'Tekst pojawi się po odczytaniu dokumentu.',
    textLabel: (page: number) => `Tekst odczytany ze strony ${String(page)}`,
    pagesWithoutText: (pages: readonly number[]) =>
      `Bez warstwy tekstowej: ${pages.length === 1 ? 'strona' : 'strony'} ${formatList(pages)}.`,
  },

  processing: {
    title: 'Trwa analiza dokumentu',
    steps: {
      file: 'Plik wczytany',
      reading: 'Odczyt tekstu',
      analysis: 'Analiza AI',
      result: 'Wynik',
    },
    opening: 'Otwieranie pliku',
    readingProgress: (current: number, total: number) =>
      `Strona ${String(current)} z ${String(total)}`,
    readDone: (pages: number, characters: number) =>
      `${String(pages)} ${pluralize(pages, 'strona', 'strony', 'stron')}, ${characters.toLocaleString('pl-PL')} znaków`,
    elapsed: (seconds: number) => `${String(seconds)} s`,
    analysisHint: 'Model czyta dokument i przygotowuje dane. Zwykle trwa to kilkanaście sekund.',
    waiting: 'Oczekuje',
    cancel: 'Anuluj analizę',
    announceReading: 'Odczytywanie tekstu dokumentu.',
    announceAnalysis: 'Trwa analiza AI.',
    announceDone: 'Analiza zakończona. Wyniki są gotowe.',
  },

  results: {
    heading: 'Wyniki analizy',
    untitled: 'Dokument bez tytułu',
    facts: {
      type: 'Typ',
      language: 'Język',
      date: 'Data dokumentu',
      pages: 'Strony',
      unknown: 'nie określono',
    },
    download: 'Pobierz JSON',
    summary: 'Podsumowanie',
    keyPoints: 'Kluczowe punkty',
    amounts: 'Kwoty',
    amountCount: (count: number) =>
      `${String(count)} ${pluralize(count, 'pozycja', 'pozycje', 'pozycji')}`,
    amountColumn: 'Kwota',
    contextColumn: 'Czego dotyczy',
    noCurrency: 'waluta nieokreślona',
    parties: 'Organizacje i osoby',
    organizations: 'Organizacje',
    people: 'Osoby',
    dates: 'Ważne daty',
    keywords: 'Słowa kluczowe',
    empty: {
      amounts: 'W dokumencie nie znaleziono kwot.',
      organizations: 'Nie znaleziono organizacji.',
      people: 'Nie znaleziono osób.',
      dates: 'W dokumencie nie znaleziono dat.',
      keywords: 'Brak słów kluczowych.',
    },
    pagesWithoutText: (pages: readonly number[]) =>
      pages.length === 1
        ? `Strona ${formatList(pages)} nie zawiera tekstu (prawdopodobnie to skan), więc jej treść nie została przeanalizowana.`
        : `Strony ${formatList(pages)} nie zawierają tekstu (prawdopodobnie to skany), więc ich treść nie została przeanalizowana.`,
    truncated: 'Dokument był zbyt długi, dlatego przeanalizowano tylko jego początkową część.',
  },

  json: {
    title: 'Dane JSON',
    description: `Wynik zgodny ze schematem danych w wersji ${SCHEMA_VERSION}.`,
    copy: 'Kopiuj',
    copied: 'Skopiowano',
    copyFailed: 'Nie udało się skopiować',
    download: 'Pobierz plik .json',
    viewerLabel: 'Podgląd danych JSON',
  },

  errorPanel: {
    retry: 'Spróbuj ponownie',
    chooseAnother: 'Wybierz inny plik',
    retryAfter: (seconds: number) => `Możesz spróbować ponownie za ${String(seconds)} s.`,
  },

  errorTitles: {
    file: 'Nie można przeanalizować tego pliku',
    document: 'Nie udało się odczytać dokumentu',
    connection: 'Brak odpowiedzi usługi analizy',
    analysis: 'Analiza nie powiodła się',
    cancelled: 'Analiza została przerwana',
  },

  errors: {
    FILE_EMPTY: 'Wybrany plik jest pusty.',
    FILE_NOT_PDF: 'To nie jest plik PDF. Wybierz dokument w formacie PDF.',
    FILE_TOO_LARGE: 'Plik jest większy niż 10 MB. Wybierz mniejszy dokument.',
    PDF_ENCRYPTED: 'Plik jest zabezpieczony hasłem. Usuń zabezpieczenie i wgraj go ponownie.',
    PDF_INVALID: 'Plik jest uszkodzony albo nie jest poprawnym dokumentem PDF.',
    PDF_TOO_MANY_PAGES: `Dokument ma więcej niż ${String(LIMITS.maxPages)} stron.`,
    PDF_NO_TEXT:
      'Dokument nie zawiera warstwy tekstowej – najpewniej to skan. Aplikacja analizuje obecnie tylko pliki PDF z tekstem.',
    INVALID_REQUEST: 'Nie udało się przygotować dokumentu do analizy. Spróbuj ponownie.',
    UNSUPPORTED_MEDIA_TYPE: 'Usługa analizy odrzuciła format danych.',
    PAYLOAD_TOO_LARGE: 'Tekst dokumentu jest zbyt obszerny, aby go wysłać do analizy.',
    TEXT_TOO_SHORT:
      'Dokument zawiera za mało tekstu, aby przygotować rzetelne podsumowanie. Jeśli to skan, zapisz go jako PDF z warstwą tekstową.',
    TEXT_TOO_LONG: 'Dokument jest zbyt długi do analizy. Wybierz krótszy plik.',
    ORIGIN_NOT_ALLOWED: 'Ta strona nie ma dostępu do usługi analizy.',
    METHOD_NOT_ALLOWED: 'Usługa analizy odrzuciła żądanie.',
    NOT_FOUND: 'Usługa analizy jest niedostępna pod skonfigurowanym adresem.',
    RATE_LIMITED: 'Wysłano zbyt wiele żądań w krótkim czasie. Odczekaj chwilę i spróbuj ponownie.',
    AI_NOT_CONFIGURED: 'Usługa analizy AI nie jest jeszcze skonfigurowana.',
    AI_INVALID_RESPONSE: 'Model AI zwrócił niepoprawne dane. Spróbuj ponownie.',
    AI_UPSTREAM_ERROR: 'Usługa AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę.',
    INTERNAL_ERROR: 'Wystąpił nieoczekiwany błąd. Spróbuj ponownie.',
    NOT_CONFIGURED: 'Adres usługi analizy nie jest skonfigurowany.',
    NETWORK_ERROR: 'Nie udało się połączyć z usługą analizy. Sprawdź połączenie z internetem.',
    TIMEOUT: 'Analiza trwała zbyt długo i została przerwana. Spróbuj ponownie.',
    ABORTED: 'Analiza została anulowana. Możesz uruchomić ją ponownie dla tego samego dokumentu.',
    INVALID_RESPONSE: 'Otrzymano niepoprawną odpowiedź z serwera. Spróbuj ponownie.',
  } satisfies Record<AppErrorCode, string>,

  footer: {
    note: 'PDF Insight – projekt rekrutacyjny',
    schemaVersion: `Schemat danych ${SCHEMA_VERSION}`,
  },
} as const;

export type ErrorTitleKey = keyof typeof pl.errorTitles;

export function errorTitleKey(code: AppErrorCode): ErrorTitleKey {
  if (code.startsWith('FILE_')) {
    return 'file';
  }
  if (code.startsWith('PDF_') || code.startsWith('TEXT_')) {
    return 'document';
  }
  if (code === 'NETWORK_ERROR' || code === 'TIMEOUT' || code === 'NOT_CONFIGURED') {
    return 'connection';
  }
  if (code === 'ABORTED') {
    return 'cancelled';
  }
  return 'analysis';
}
