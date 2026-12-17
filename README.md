# PDF Insight

[![CI/CD](https://github.com/batuhanyigitt/pdf-insight/actions/workflows/ci.yml/badge.svg)](https://github.com/batuhanyigitt/pdf-insight/actions/workflows/ci.yml)

Aplikacja webowa, która wczytuje plik PDF, tworzy jego krótkie podsumowanie i zamienia treść
w uporządkowane dane JSON. Frontend działa na GitHub Pages, a wywołania AI przechodzą przez
Cloudflare Worker, który przechowuje klucz API.

> **Status:** etap 2 – kompletny frontend (wgrywanie, odczyt PDF w przeglądarce, podgląd,
> stany interfejsu, wyniki, eksport JSON). Integracja z modelem AI w Workerze powstaje w etapie 3;
> do tego czasu interfejs można przejrzeć w [trybie demonstracyjnym](#tryb-demonstracyjny).

- **Demo:** <https://batuhanyigitt.github.io/pdf-insight/> (aktywne po pierwszym wdrożeniu)
- **Repozytorium:** <https://github.com/batuhanyigitt/pdf-insight>
- **Zrzut ekranu:** _zostanie dodany po wdrożeniu_
- **Praca z AI:** [AI_LOG.md](./AI_LOG.md)

## Spis treści

- [Architektura](#architektura)
- [Struktura repozytorium](#struktura-repozytorium)
- [Decyzje architektoniczne](#decyzje-architektoniczne)
- [Kontrakt danych](#kontrakt-danych)
- [Interfejs](#interfejs)
- [Uruchomienie lokalne](#uruchomienie-lokalne)
- [Zmienne środowiskowe](#zmienne-środowiskowe)
- [Wdrożenie](#wdrożenie)
- [Testy i jakość kodu](#testy-i-jakość-kodu)
- [Zakres funkcjonalny](#zakres-funkcjonalny)
- [Znane ograniczenia](#znane-ograniczenia)

## Architektura

```mermaid
flowchart LR
  user([Użytkownik]) -->|plik PDF| spa
  subgraph browser[Przeglądarka · GitHub Pages]
    spa[React + TypeScript] --> pdfjs[PDF.js<br/>odczyt tekstu stron]
    pdfjs --> client[Klient API<br/>walidacja Zod]
  end
  client -->|POST /analyze<br/>tylko tekst| worker
  subgraph backend[Cloudflare Worker]
    worker[CORS, limity,<br/>walidacja wejścia] --> llm[Wywołanie LLM<br/>klucz w sekretach]
    llm --> zod[Walidacja Zod<br/>1 ponowna próba]
  end
  zod -->|JSON zgodny ze schematem| client
  client --> view[Widok wyników<br/>i pobranie .json]
```

1. Użytkownik wybiera plik PDF. Plik **nie opuszcza przeglądarki** – PDF.js odczytuje tekst
   każdej strony lokalnie.
2. Do Workera trafia wyłącznie tekst stron (`POST /analyze`). Worker sprawdza pochodzenie
   żądania (CORS), rozmiar, typ treści i zgodność z kontraktem.
3. Worker wywołuje model językowy i waliduje odpowiedź schematem Zod; przy błędnej odpowiedzi
   ponawia próbę jeden raz, potem zwraca kod błędu.
4. Przeglądarka ponownie waliduje wynik tym samym schematem przed wyświetleniem (F-04)
   i umożliwia pobranie pliku `.json`.

## Struktura repozytorium

```
pdf-insight/
├─ apps/
│  ├─ web/                    # React SPA (Vite, Tailwind CSS, Lucide, PDF.js) → GitHub Pages
│  │  ├─ vite/                # plugin serwujący zasoby PDF.js z własnej domeny
│  │  └─ src/
│  │     ├─ api/              # klient HTTP do Workera, typy błędów, tryb demonstracyjny
│  │     ├─ components/       # UI: home/, upload/, document/, processing/, results/, …
│  │     ├─ hooks/            # useDocumentAnalysis – orkiestracja całego przepływu
│  │     ├─ i18n/pl.ts        # wszystkie teksty interfejsu (po polsku)
│  │     └─ lib/              # logika bez UI: pdf/, walidacja, maszyna stanów, formatowanie
│  └─ worker/                 # Cloudflare Worker (proxy API, klucz w sekretach)
│     └─ src/
│        ├─ http/             # CORS, odpowiedzi, limitowany odczyt body
│        └─ routes/           # /health, /analyze
├─ packages/
│  └─ shared/                 # kontrakt danych: schematy Zod, typy, stałe, walidatory ISO
├─ .github/workflows/ci.yml   # lint › typecheck › test › build › deploy
├─ .env.example               # zmienne frontendu (bez sekretów)
├─ README.md
└─ AI_LOG.md
```

## Decyzje architektoniczne

1. **Monorepo (npm workspaces): `apps/web`, `apps/worker`, `packages/shared`.** Dwie jednostki
   wdrożenia (Pages i Worker) mają osobne zależności, a kontrakt danych istnieje w jednym miejscu.
   Pakiet `shared` jest używany bezpośrednio jako kod TypeScript – bez osobnego kroku budowania.
2. **PDF czytany w przeglądarce (PDF.js).** Plik nie jest nigdzie wysyłany – do API trafia sam
   tekst. Darmowy plan Cloudflare Workers daje 10 ms CPU na żądanie, więc parsowanie PDF po
   stronie serwera i tak by się nie zmieściło.
3. **Jeden schemat Zod walidowany dwa razy.** Worker waliduje odpowiedź modelu (i decyduje
   o ponownej próbie), przeglądarka waliduje wynik przed wyświetleniem (F-04). Wspólny kod
   chroni przed rozjazdem wersji.
4. **Kody błędów zamiast komunikatów w API.** Worker zwraca kod (`RATE_LIMITED`,
   `TEXT_TOO_SHORT`, …) i flagę `retryable`; polskie komunikaty są tylko w `i18n/pl.ts`.
   Typ `Record<AnalysisErrorCode, string>` wymusza tłumaczenie każdego kodu.
5. **Bez routera.** Aplikacja ma jeden widok, więc problem 404 przy odświeżaniu podstron na
   GitHub Pages nie występuje. `base` w Vite pochodzi z nazwy repozytorium przekazywanej przez
   CI (`BASE_PATH`).
6. **Bezpieczeństwo w warstwach.** Klucz LLM wyłącznie jako sekret Workera; CORS z listą
   dozwolonych domen; `/analyze` wymaga dozwolonego nagłówka `Origin`; limit rozmiaru liczony na
   strumieniu (nie tylko z `Content-Length`); ESLint blokuje `dangerouslySetInnerHTML`
   i `console.log`; Worker nie loguje treści dokumentów.
7. **TypeScript w trybie maksymalnie ścisłym.** Oprócz `strict`: `noUncheckedIndexedAccess`,
   `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature` i inne. ESLint
   `strictTypeChecked` zabrania `any`.
8. **Identyfikacja wizualna: dokument i zakreślacz.** Limonkowy akcent z briefu działa jak
   zakreślacz – zaznacza to, co analiza znalazła (kwoty), oraz główną akcję. Nigdy nie jest
   kolorem tekstu na białym tle (kontrast); zawsze stanowi tło dla grafitowego tekstu. Jeden
   krój – Archivo w zmiennej szerokości (szeroki w nagłówkach, normalny w treści) – oraz
   JetBrains Mono tylko w podglądzie JSON. Fonty są dołączone do builda (Fontsource), bez
   zapytań do zewnętrznych serwerów.
9. **PDF.js ładowany na żądanie, zasoby z własnej domeny.** Biblioteka (ok. 400 KB) wczytuje się
   dopiero po wybraniu pliku. Worker, CMapy i fonty standardowe są serwowane spod `base` aplikacji
   (plugin `vite/pdfjs-assets.ts`), więc działają pod `/<repo>/` na GitHub Pages i bez CDN.
10. **Odtwarzanie układu tekstu.** Fragmenty z PDF.js są składane w linie według współrzędnych
    (kolumny, tabele, dzielenie wyrazów), a powtarzające się nagłówki i stopki („Strona 3 z 12”)
    są usuwane przed wysłaniem do modelu. Strony bez warstwy tekstowej są wykrywane i zgłaszane.
11. **Przepływ jako maszyna stanów.** `idle → reading → analyzing → success | failed` w czystym
    reducerze (`lib/workflow.ts`, testy jednostkowe). Każdy wybór pliku to osobne „uruchomienie”,
    więc spóźniona odpowiedź nie nadpisze nowszego dokumentu; analizę można anulować i ponowić
    bez ponownego odczytu PDF.
12. **Dostawca LLM za wspólnym interfejsem (etap 3).** Wybór dostawcy zależy od warunków
    darmowych limitów i przetwarzania danych w EOG; logika promptu i walidacji nie zależy od
    konkretnego API.

## Kontrakt danych

Źródło prawdy: [`packages/shared/src/schemas/analysis.ts`](./packages/shared/src/schemas/analysis.ts).
Struktura jest zgodna z sekcją 04 briefu; pola można dodawać, ale nie usuwać.

```json
{
  "document": {
    "fileName": "umowa.pdf",
    "pages": 4,
    "language": "pl",
    "type": "umowa",
    "title": "Umowa serwisowa",
    "date": "2026-09-01"
  },
  "summary": "Umowa określa zasady… (3–5 zdań)",
  "keyPoints": ["Okres umowy 12 mies.", "…"],
  "entities": { "organizations": ["Przykład sp. z o.o."], "people": [] },
  "amounts": [{ "value": 12500, "currency": "PLN", "context": "wynagrodzenie" }],
  "dates": [{ "date": "2026-10-01", "context": "termin płatności" }],
  "keywords": ["serwis", "SLA"],
  "meta": {
    "schemaVersion": "1.0.0",
    "generatedAt": "2026-12-17T16:00:00.000Z",
    "model": "…",
    "pagesWithoutText": [],
    "truncated": false
  }
}
```

**Reguły walidacji**

- Brak informacji to `null` lub `[]` – model nie zgaduje. `language`, `title`, `date`
  i `amounts[].currency` mogą być `null`.
- `document.type`: `faktura | umowa | oferta | raport | inne`.
- `language`: kod ISO 639-1 (statyczna lista 183 kodów), `currency`: kod ISO 4217
  (aktualne kody oraz wycofane po 1999 r., np. `HRK`, `DEM`).
- Daty w formacie ISO 8601 z kontrolą kalendarza (np. `2026-02-30` jest odrzucane). Dopuszczalna
  jest mniejsza precyzja (`2027-04`, `2027`), gdy dokument nie podaje dnia – zamiast zmyślania.
- `summary`: 3–5 zdań. Polskie skróty („sp. z o.o.”, „ul.”, „r.”) utrudniają liczenie zdań, więc
  licznik zwraca zakres (pewne i możliwe granice zdań). Podsumowanie jest odrzucane tylko wtedy,
  gdy na pewno ma mniej niż 3 lub więcej niż 5 zdań.
- `keyPoints`: 3–7 pozycji; listy podmiotów i słów kluczowych bez duplikatów (bez względu
  na wielkość liter); limity długości wszystkich pól tekstowych.
- `meta` to pole dodane ponad wymagania briefu: wersja schematu, czas analizy, model,
  strony bez warstwy tekstowej (np. skany) i informacja o skróceniu tekstu.

## Interfejs

- **Ekran startowy:** pole wgrywania w formie kartki papieru (przeciągnij i upuść albo wybór
  z dysku, obsługa klawiaturą), walidacja typu, sygnatury `%PDF-` i rozmiaru (maks. 10 MB),
  informacja o przetwarzaniu tekstu przez model AI.
- **Przetwarzanie:** cztery kroki przepływu z postępem odczytu („Strona 3 z 12”), czasem
  analizy i przyciskiem anulowania.
- **Dokument:** podgląd stron (canvas, ostry na ekranach HiDPI), odczytany tekst każdej strony,
  informacja o stronach bez warstwy tekstowej.
- **Wyniki:** tytuł i metadane, podsumowanie, kluczowe punkty, kwoty (format `pl-PL`, waluty
  ISO 4217), organizacje i osoby, oś czasu dat, słowa kluczowe, podgląd JSON z kolorowaniem
  składni (bez `dangerouslySetInnerHTML`), kopiowanie i pobieranie pliku `.json`.
- **Stany błędów:** konkretny komunikat po polsku i dalsza droga („Spróbuj ponownie”, „Wybierz
  inny plik”); fokus przechodzi do wyniku lub błędu, zmiany stanu są ogłaszane czytnikom ekranu.
- Responsywność od 360 px, widoczny fokus, `prefers-reduced-motion`.

### Tryb demonstracyjny

```bash
npm run dev:demo
```

Odczyt i podgląd PDF działają normalnie, ale zamiast wywołania AI zwracany jest przykładowy wynik
(oparty na umowie testowej z briefu), oznaczony paskiem „Tryb demonstracyjny”. Stany błędów można
podejrzeć parametrem adresu, np. `http://localhost:5173/?demoError=RATE_LIMITED`. Tryb działa tylko
na serwerze deweloperskim – kod demonstracyjny nie trafia do builda produkcyjnego.

## Uruchomienie lokalne

Wymagania: **Node.js ≥ 22.19** (wymóg Wrangler 4) i npm 10.

```bash
npm ci

# Worker (API) – http://localhost:8787
cp apps/worker/.dev.vars.example apps/worker/.dev.vars   # uzupełnij LLM_API_KEY
npm run dev:worker

# Frontend – http://localhost:5173 (w drugim terminalu)
npm run dev
```

| Skrypt                 | Opis                                                       |
| ---------------------- | ---------------------------------------------------------- |
| `npm run dev`          | serwer deweloperski frontendu (Vite)                       |
| `npm run dev:demo`     | frontend w trybie demonstracyjnym (bez wywołania AI)       |
| `npm run dev:worker`   | lokalny Worker (`wrangler dev`)                            |
| `npm run build`        | produkcyjny build frontendu do `apps/web/dist`             |
| `npm run build:worker` | bundel Workera bez wdrażania (`wrangler deploy --dry-run`) |
| `npm run lint`         | ESLint, zero ostrzeżeń                                     |
| `npm run format`       | Prettier                                                   |
| `npm run typecheck`    | TypeScript we wszystkich pakietach                         |
| `npm test`             | Vitest (projekty: shared, worker, web)                     |
| `npm run check`        | wszystkie powyższe kontrole po kolei                       |

## Zmienne środowiskowe

| Zmienna           | Gdzie                                                           | Opis                                                                                     |
| ----------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `VITE_API_URL`    | `.env.local` lokalnie, zmienna repozytorium GitHub w CI         | Publiczny adres Workera. Trafia do bundla przeglądarki – **nigdy nie zawiera sekretów**. |
| `BASE_PATH`       | ustawiana automatycznie w CI                                    | Ścieżka GitHub Pages (`/<repo>/`).                                                       |
| `ALLOWED_ORIGINS` | `apps/worker/wrangler.jsonc` (`vars`)                           | Lista domen dopuszczonych przez CORS, oddzielona przecinkami.                            |
| `LLM_API_KEY`     | `apps/worker/.dev.vars` lokalnie, `wrangler secret` w produkcji | Klucz dostawcy LLM. Nigdy we frontendzie ani w repozytorium.                             |

Pliki `.env*` (poza `.env.example`) i `.dev.vars` są wykluczone w `.gitignore`.

## Wdrożenie

**Frontend (GitHub Pages)** – workflow [`ci.yml`](./.github/workflows/ci.yml) uruchamia
lint › typecheck › test › build › deploy przy każdym pushu do `main`.

1. _Settings → Pages → Source:_ **GitHub Actions**.
2. _Settings → Secrets and variables → Actions → Variables:_ `VITE_API_URL` = adres Workera.

**Worker (Cloudflare)**

```bash
npx wrangler login
# ALLOWED_ORIGINS w apps/worker/wrangler.jsonc zawiera już https://batuhanyigitt.github.io
npx wrangler secret put LLM_API_KEY --cwd apps/worker
npm run deploy -w @pdf-insight/worker
```

## Testy i jakość kodu

- **Vitest** w trzech projektach: `shared` (schematy, walidatory ISO, licznik zdań),
  `worker` (routing, CORS, limity, kody błędów), `web` (konfiguracja, klient API: timeout,
  przerwanie, błędna odpowiedź).
- **ESLint** (`strictTypeChecked`, React Hooks, jsx-a11y) i **Prettier** – CI odrzuca każde
  ostrzeżenie.
- Commity w konwencji **Conventional Commits** (`feat:`, `fix:`, `docs:`, `test:`, `ci:`, `chore:`).

## Zakres funkcjonalny

| ID   | Priorytet | Wymaganie                          | Status           |
| ---- | --------- | ---------------------------------- | ---------------- |
| F-01 | MUST      | Wgrywanie PDF (drag & drop, 10 MB) | gotowe           |
| F-02 | MUST      | Odczyt tekstu (PDF.js)             | gotowe           |
| F-03 | MUST      | Podsumowanie 3–5 zdań              | etap 3 (AI)      |
| F-04 | MUST      | Dane strukturalne + walidacja      | walidacja gotowa |
| F-05 | MUST      | Widok, podgląd i eksport JSON      | gotowe           |
| F-06 | MUST      | Stany: ładowanie, błąd, pusty      | gotowe           |
| F-07 | MUST      | Publiczne demo na GitHub Pages     | pipeline gotowy  |
| F-08 | SHOULD    | Długie dokumenty (fragmenty)       | etap 6           |
| F-09 | SHOULD    | Historia analiz (lokalnie)         | etap 6           |
| F-10 | COULD     | OCR skanów                         | opcjonalnie      |

## Znane ograniczenia

- `POST /analyze` waliduje wejście, ale integracja z modelem AI powstaje w etapie 3 – do tego
  czasu poprawne żądanie kończy się kodem `AI_NOT_CONFIGURED`, a interfejs pokazuje odpowiedni
  komunikat. Pełny przepływ można obejrzeć w trybie demonstracyjnym.
- Strony bez warstwy tekstowej (skany) nie są analizowane, dopóki nie powstanie opcjonalny OCR
  (F-10); będą wymieniane w `meta.pagesWithoutText`.
- Ochrona przed nadużyciami: CORS dotyczy tylko przeglądarek, dlatego w etapie 3 dochodzi
  limit żądań na adres IP.
