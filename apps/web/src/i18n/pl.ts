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
} as const;
