import type { AnalysisErrorCode } from '../api/errors';

/**
 * All user-facing copy (Polish). Components never hard-code text, so wording is reviewed
 * in one place and a second language could be added without touching components.
 */
export const pl = {
  app: {
    name: 'PDF Insight',
    skipToContent: 'Przejdź do treści',
  },
  intro: {
    title: 'Podsumowanie i dane z dokumentu PDF w kilka sekund',
    description:
      'Wgraj plik PDF z warstwą tekstową. Sztuczna inteligencja przygotuje krótkie podsumowanie oraz uporządkowane dane, które pobierzesz jako plik JSON.',
  },
  upload: {
    comingSoonTitle: 'Wgrywanie plików – wkrótce',
    comingSoonDescription:
      'Tutaj pojawi się pole do przeciągnięcia pliku PDF (maks. 10 MB). Trwają prace nad aplikacją.',
  },
  privacy: {
    title: 'Jak przetwarzamy Twój plik',
    body: 'Tekst jest odczytywany z pliku PDF w Twojej przeglądarce, a następnie wysyłany do zewnętrznego modelu AI wyłącznie w celu analizy. Nie wgrywaj dokumentów zawierających dane wrażliwe.',
  },
  steps: {
    title: 'Jak to działa',
    stepLabel: 'Krok',
    items: [
      {
        title: 'Wgranie PDF',
        description: 'Przeciągnij plik lub wybierz go z dysku.',
      },
      {
        title: 'Odczyt tekstu',
        description: 'Tekst jest odczytywany lokalnie, w przeglądarce.',
      },
      {
        title: 'Analiza AI',
        description: 'Model AI tworzy podsumowanie i wyodrębnia dane.',
      },
      {
        title: 'Wynik',
        description: 'Przejrzyj wyniki i pobierz plik JSON.',
      },
    ],
  },
  footer: {
    note: 'PDF Insight – projekt rekrutacyjny',
    schemaVersion: 'Wersja schematu danych',
  },
  errors: {
    INVALID_REQUEST: 'Nie udało się przetworzyć dokumentu. Spróbuj ponownie.',
    UNSUPPORTED_MEDIA_TYPE: 'Nieobsługiwany format danych.',
    PAYLOAD_TOO_LARGE: 'Dokument jest zbyt duży do analizy.',
    TEXT_TOO_SHORT:
      'Dokument zawiera za mało tekstu do analizy. Jeśli to skan, zapisz go jako PDF z warstwą tekstową.',
    TEXT_TOO_LONG: 'Dokument jest zbyt długi do analizy. Wybierz krótszy plik.',
    ORIGIN_NOT_ALLOWED: 'Ta strona nie ma dostępu do usługi analizy.',
    METHOD_NOT_ALLOWED: 'Nieprawidłowe żądanie do usługi analizy.',
    NOT_FOUND: 'Usługa analizy jest niedostępna pod skonfigurowanym adresem.',
    RATE_LIMITED: 'Wysłano zbyt wiele żądań. Odczekaj chwilę i spróbuj ponownie.',
    AI_NOT_CONFIGURED: 'Usługa analizy AI nie jest jeszcze skonfigurowana.',
    AI_INVALID_RESPONSE: 'Model AI zwrócił niepoprawną odpowiedź. Spróbuj ponownie.',
    AI_UPSTREAM_ERROR: 'Usługa AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę.',
    INTERNAL_ERROR: 'Wystąpił nieoczekiwany błąd. Spróbuj ponownie.',
    NOT_CONFIGURED: 'Adres usługi analizy nie jest skonfigurowany.',
    NETWORK_ERROR: 'Brak połączenia z usługą analizy. Sprawdź połączenie z internetem.',
    TIMEOUT: 'Analiza trwała zbyt długo. Spróbuj ponownie.',
    ABORTED: 'Analiza została przerwana.',
    INVALID_RESPONSE: 'Otrzymano niepoprawną odpowiedź z serwera. Spróbuj ponownie.',
  } satisfies Record<AnalysisErrorCode, string>,
} as const;
