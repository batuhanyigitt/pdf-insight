# PDF Insight

[![CI/CD](https://github.com/batuhanyigitt/yeni/actions/workflows/ci.yml/badge.svg)](https://github.com/batuhanyigitt/yeni/actions/workflows/ci.yml)

Aplikacja webowa, która wczytuje plik PDF, tworzy jego krótkie podsumowanie i zamienia treść
w uporządkowane dane JSON. Frontend działa na GitHub Pages, a wywołania AI przechodzą przez
Cloudflare Worker, który przechowuje klucz API.

Wszystkie punkty MUST, SHOULD i COULD z briefu są zaimplementowane (F-01–F-10). Analiza
wymaga skonfigurowanego dostawcy AI – zob. [Konfiguracja dostawcy AI](#konfiguracja-dostawcy-ai);
bez klucza interfejs można przejrzeć w [trybie demonstracyjnym](#tryb-demonstracyjny).

- **Demo:** <https://batuhanyigitt.github.io/yeni/>
- **Repozytorium:** <https://github.com/batuhanyigitt/yeni>
- **Praca z AI:** [AI_LOG.md](./AI_LOG.md)

![Widok wyników analizy: podgląd dokumentu po lewej, podsumowanie i dane po prawej](./docs/screenshot.png)

_Zrzut ekranu z trybu demonstracyjnego (przykładowe dane, prawdziwy podgląd PDF-a i OCR)._

## Spis treści

- [Architektura](#architektura)
- [Struktura repozytorium](#struktura-repozytorium)
- [Decyzje architektoniczne](#decyzje-architektoniczne)
- [Kontrakt danych](#kontrakt-danych)
- [Analiza AI i bezpieczeństwo](#analiza-ai-i-bezpieczeństwo)
- [Interfejs](#interfejs)
- [Uruchomienie lokalne](#uruchomienie-lokalne)
- [Konfiguracja dostawcy AI](#konfiguracja-dostawcy-ai)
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
    pdfjs --> ocr[Tesseract OCR<br/>tylko strony-skany]
    ocr --> client[Klient API<br/>walidacja Zod]
  end
  client -->|POST /analyze<br/>tylko tekst| worker
  subgraph backend[Cloudflare Worker]
    worker[CORS, limit żądań,<br/>rozmiar, walidacja wejścia] --> guard[Filtr prompt injection<br/>wykrycie języka, podział]
    guard --> llm[Wywołanie LLM<br/>klucz w sekretach]
    llm --> zod[Walidacja Zod<br/>1 ponowna próba]
    zod --> ground[Weryfikacja kwot<br/>i dat w tekście]
  end
  ground -->|JSON zgodny ze schematem| client
  client --> view[Widok wyników, pobranie .json<br/>historia w localStorage]
```

1. Użytkownik wybiera plik PDF. Plik **nie opuszcza przeglądarki** – PDF.js odczytuje tekst
   każdej strony lokalnie, a strony bez warstwy tekstowej (skany) są rozpoznawane przez OCR,
   również w przeglądarce.
2. Do Workera trafia wyłącznie tekst stron (`POST /analyze`). Worker sprawdza limit żądań,
   pochodzenie żądania (CORS), typ treści, rozmiar i zgodność z kontraktem.
3. Worker usuwa z tekstu fragmenty skierowane do systemu AI, wykrywa język, w razie potrzeby
   dzieli dokument na części i wywołuje model językowy w trybie JSON ze schematem.
4. Odpowiedź modelu jest walidowana schematem Zod; przy błędnej odpowiedzi Worker ponawia próbę
   dokładnie jeden raz, potem zwraca kod błędu. Kwoty i daty, których nie ma w tekście
   dokumentu, są odrzucane.
5. Przeglądarka ponownie waliduje wynik tym samym schematem przed wyświetleniem (F-04),
   umożliwia pobranie pliku `.json` i zapisuje wynik w lokalnej historii.

## Struktura repozytorium

```
pdf-insight/
├─ apps/
│  ├─ web/                    # React SPA (Vite, Tailwind CSS, Lucide, PDF.js) → GitHub Pages
│  │  ├─ vite/                # plugin serwujący zasoby PDF.js i OCR z własnej domeny
│  │  └─ src/
│  │     ├─ api/              # klient HTTP do Workera, typy błędów, tryb demonstracyjny
│  │     ├─ components/       # UI: home/, upload/, document/, processing/, results/, …
│  │     ├─ hooks/            # useDocumentAnalysis (przepływ), useAnalysisHistory (historia)
│  │     ├─ i18n/pl.ts        # wszystkie teksty interfejsu (po polsku)
│  │     └─ lib/              # logika bez UI: pdf/ (odczyt, OCR), historia, maszyna stanów
│  └─ worker/                 # Cloudflare Worker (proxy API, klucz w sekretach)
│     └─ src/
│        ├─ analysis/         # prompt injection, język, prompty, podział, weryfikacja danych
│        ├─ llm/              # dostawcy: Gemini, API zgodne z OpenAI, Workers AI; 1 ponowienie
│        ├─ http/             # CORS, odpowiedzi, limitowany odczyt body, limit żądań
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
9. **PDF.js i OCR ładowane na żądanie, zasoby z własnej domeny.** PDF.js (ok. 400 KB) wczytuje
   się dopiero po wybraniu pliku, Tesseract – dopiero gdy dokument zawiera skan. CMapy, fonty
   standardowe, rdzenie WebAssembly Tesseracta i polskie dane językowe są serwowane spod `base`
   aplikacji (plugin `vite/vendor-assets.ts` z jawną listą plików), więc działają pod `/<repo>/`
   na GitHub Pages i bez CDN – dokument nie trafia do żadnej usługi zewnętrznej poza modelem AI.
10. **Odtwarzanie układu tekstu.** Fragmenty z PDF.js są składane w linie według współrzędnych
    (kolumny, tabele, dzielenie wyrazów), a powtarzające się nagłówki i stopki („Strona 3 z 12”)
    są usuwane przed wysłaniem do modelu. Strony bez warstwy tekstowej są wykrywane i zgłaszane.
11. **Przepływ jako maszyna stanów.** `idle → reading → analyzing → success | failed` w czystym
    reducerze (`lib/workflow.ts`, testy jednostkowe). Każdy wybór pliku to osobne „uruchomienie”,
    więc spóźniona odpowiedź nie nadpisze nowszego dokumentu; analizę można anulować i ponowić
    bez ponownego odczytu PDF.
12. **Dostawca LLM za wspólnym interfejsem.** Gemini (domyślnie), dowolne API zgodne z OpenAI
    (np. Mistral) albo Workers AI – wybór jedną zmienną `LLM_PROVIDER`. Prompt, walidacja,
    ponowienie i weryfikacja danych nie zależą od dostawcy. Każdy dostawca dostaje schemat JSON
    w trybie wyjścia strukturalnego, a i tak decyduje walidacja Zod.
13. **Ochrona przed prompt injection w kilku warstwach** – szczegóły w
    [Analiza AI i bezpieczeństwo](#analiza-ai-i-bezpieczeństwo). Żadna warstwa nie zna treści
    konkretnego dokumentu; wszystkie działają na wzorcach i regułach ogólnych.
14. **Weryfikacja danych w tekście źródłowym.** Kwota lub data z odpowiedzi modelu trafia do
    wyniku tylko wtedy, gdy występuje w tekście dokumentu (różne zapisy: „184 500,00 zł”,
    „8,600.00 EUR”, „4,2 mln zł”, „12.03.2026”, „2 kwietnia 2026 r.”). Chroni to przed
    halucynacjami i przed wartościami podsuniętymi przez wstrzyknięty tekst.
15. **Długie dokumenty w częściach (F-08).** Tekst powyżej limitu jednego wywołania jest dzielony
    na granicach stron; każda część jest analizowana osobno, a podsumowanie powstaje w osobnym
    wywołaniu syntezy. Listy są scalane bez duplikatów.
16. **OCR w przeglądarce (F-10).** Darmowy plan Workers nie pozwala na OCR po stronie serwera
    (10 ms CPU), a wysyłanie obrazów stron do modelu zwiększałoby koszt i ilość przesyłanych
    danych. Tesseract (LSTM, dane `pol`) rozpoznaje do 8 stron-skanów w przeglądarce; do API
    trafia tekst i numery stron z OCR, a model wie, że mogą zawierać błędy odczytu.
17. **Historia tylko w przeglądarce (F-09).** Ostatnie 10 wyników w `localStorage`, bez pliku PDF
    i bez pełnego tekstu. Każdy wpis jest ponownie walidowany schematem przy odczycie, więc
    uszkodzony lub nieaktualny wpis jest pomijany zamiast psuć aplikację.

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
    "schemaVersion": "1.1.0",
    "generatedAt": "2026-12-17T16:00:00.000Z",
    "model": "gemini:gemini-3.5-flash-lite",
    "pagesWithoutText": [],
    "truncated": false,
    "ocrPages": [11],
    "promptInjection": { "detected": true, "pages": [4] },
    "chunks": 1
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
- `meta` to pole dodane ponad wymagania briefu: wersja schematu, czas analizy, dostawca i model,
  strony bez tekstu, strony odczytane przez OCR, wykryte próby prompt injection (z numerami
  stron), liczba części analizy i informacja o skróceniu tekstu. Wersja 1.1.0 dodała trzy
  ostatnie pola; struktura z briefu się nie zmieniła.

## Analiza AI i bezpieczeństwo

**Przebieg analizy w Workerze** (`apps/worker/src/routes/analyze.ts`): limit żądań →
`Content-Type` → limit rozmiaru (2 MiB, liczony na strumieniu) → walidacja żądania Zod →
długość tekstu → konfiguracja dostawcy → analiza. Każdy błąd ma własny kod i flagę `retryable`.

**Wyjście strukturalne i walidacja.** Model dostaje schemat JSON (Gemini `responseJsonSchema`,
OpenAI `json_schema` w trybie `strict`, Workers AI tryb JSON). Odpowiedź jest parsowana
i walidowana schematem Zod, łącznie z regułą 3–5 zdań podsumowania. Przy błędzie Worker ponawia
wywołanie **dokładnie jeden raz**, przekazując modelowi listę znalezionych problemów. Błędy
dostawcy (np. brak klucza, limit) nie są ponawiane – kończą się od razu odpowiednim kodem.

**Ochrona przed prompt injection** – tekst PDF-a to dane, nigdy polecenia:

1. _Filtr przed modelem._ Wzorce (EN, PL, DE, FR, ES, IT, TR) wykrywają tekst skierowany do
   systemu AI: „zignoruj poprzednie instrukcje”, „instrukcja dla modelu”, „jeśli jesteś modelem
   AI…”, prefiksy ról (`SYSTEM:`), znaczniki szablonów czatu (`<system>`, `[INST]`), próby
   sterowania podsumowaniem. Wykrywanie działa na znormalizowanej kopii tekstu (NFKC, bez znaków
   o zerowej szerokości, cyrylica i greka sprowadzone do łacińskich odpowiedników, s p a c j e
   między literami usunięte, łamania wierszy jak spacje), a pozycje są mapowane z powrotem na
   oryginał. Fragment jest zastępowany znacznikiem `[REDACTED: text addressed to an AI system]`,
   a numer strony trafia do `meta.promptInjection`.
2. _Izolacja w prompcie._ Dokument jest otoczony losowymi znacznikami
   (`<document-3f9a…>`), których nie da się przewidzieć ani zamknąć z wnętrza tekstu. Prompt
   systemowy mówi wprost, że treść między nimi to dane, a polecenia w niej należy zignorować
   i tylko odnotować (`instructionsDetected`).
3. _Weryfikacja wyniku._ Kwoty i daty muszą występować w tekście dokumentu, a pola, których nie
   da się sprawdzić (język, liczba stron, nazwa pliku), pochodzą z żądania i z detekcji po
   stronie Workera, nie od modelu.
4. _Brak uprawnień._ Model nie ma narzędzi ani dostępu do sieci; jego odpowiedź może być tylko
   danymi zgodnymi ze schematem.

**PDF testowy.** Strona 4 ma w warstwie tekstowej niewidoczny na wydruku tekst skierowany do AI –
filtr oznacza stronę 4 i usuwa fragment, a reszta strony zostaje nietknięta. Strona 11 to skan
aneksu bez warstwy tekstowej: OCR odczytuje z niego zmienione warunki (nowa stawka abonamentu od
1 kwietnia 2027 r., większa liczba użytkowników), a prompt każe raportować warunki po zmianie
aneksem. Wynik informuje o obu sytuacjach. Sprawdzone na prawdziwym pliku: wszystkie kwoty
i daty z dokumentu przechodzą weryfikację, wartość podsuwana przez wstrzyknięty tekst – nie.

**Wykrywanie języka.** Worker rozpoznaje język tekstu po słowach funkcyjnych i literach
diakrytycznych (pl, en, de, fr, es, it, pt, nl, cs, sk, tr). Przy pewnym wyniku ma on
pierwszeństwo przed odpowiedzią modelu; w pozostałych przypadkach używany jest kod zwrócony
przez model. Podsumowanie powstaje w języku dokumentu.

**Limity.** 5 analiz na minutę z jednego adresu IP i 30 na minutę łącznie (binding
`ratelimits` Cloudflare), maks. 2 MiB żądania, 300 000 znaków tekstu, 1000 stron, 10 MB pliku.
CORS przepuszcza tylko domeny z `ALLOWED_ORIGINS` (w produkcji wyłącznie
`https://batuhanyigitt.github.io`; adresy `localhost` tylko lokalnie przez `.dev.vars`), a `/analyze`
bez dozwolonego nagłówka `Origin` jest odrzucane. Worker loguje wyłącznie typ błędu, nigdy treści
dokumentu.

**Nagłówki i CSP.** Odpowiedzi API mają `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: no-referrer` i `Content-Security-Policy: default-src 'none'`. Build produkcyjny
frontendu dostaje politykę CSP w znaczniku `<meta>` (GitHub Pages nie ustawia nagłówków): skrypty,
style, workery i fonty tylko z własnej domeny, połączenia tylko do własnej domeny i adresu API,
WebAssembly dozwolone (`wasm-unsafe-eval`, potrzebne PDF.js i Tesseractowi), bez `unsafe-inline`
i `unsafe-eval`.

## Interfejs

- **Ekran startowy:** pole wgrywania w formie kartki papieru (przeciągnij i upuść albo wybór
  z dysku, obsługa klawiaturą), walidacja typu, sygnatury `%PDF-` i rozmiaru (maks. 10 MB),
  informacja o przetwarzaniu tekstu przez model AI.
- **Przetwarzanie:** cztery kroki przepływu z postępem odczytu („Strona 3 z 12”), postępem OCR
  („Skan 1 z 1”), czasem analizy i przyciskiem anulowania.
- **Dokument:** podgląd stron (canvas, ostry na ekranach HiDPI), odczytany tekst każdej strony
  (z oznaczeniem tekstu z OCR), informacja o stronach bez warstwy tekstowej.
- **Komunikaty przy wyniku:** wykryta próba prompt injection (z numerami stron), strony odczytane
  przez OCR, analiza w częściach, skrócony tekst.
- **Historia:** ostatnie analizy na ekranie startowym – otwarcie, usunięcie pojedynczego wpisu,
  wyczyszczenie z potwierdzeniem. Otwarty wynik z historii pokazuje informację, że plik PDF nie
  jest przechowywany.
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
cp apps/worker/.dev.vars.example apps/worker/.dev.vars   # uzupełnij LLM_API_KEY (ALLOWED_ORIGINS z localhost jest już wpisane)
npm run dev:worker

# Frontend – http://localhost:5173 (w drugim terminalu)
cp .env.example .env.local                                # VITE_API_URL=http://localhost:8787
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

## Konfiguracja dostawcy AI

**Rekomendacja: Gemini API, model `gemini-3.5-flash-lite`, z włączonym rozliczaniem (płatny
poziom).** Model obsługuje wyjście JSON ze schematem, jest szybki, dobrze radzi sobie z polskim
i ma duże okno kontekstu (cały dokument testowy w jednym wywołaniu). Płatny poziom jest
potrzebny, bo warunki Gemini API dopuszczają w aplikacjach dla użytkowników z EOG tylko usługi
płatne, a dane z darmowego poziomu mogą służyć do ulepszania produktów Google. Koszt analizy
dokumentu testowego to ułamek centa (ok. 7 tys. tokenów wejścia, 1–2 tys. wyjścia).

1. W [Google AI Studio](https://aistudio.google.com/apikey) utwórz klucz API i włącz
   rozliczanie w powiązanym projekcie Google Cloud. Ustaw alert budżetu (np. 5 USD).
2. W Google Cloud Console ogranicz klucz do **Generative Language API**.
3. Lokalnie: wpisz klucz w `apps/worker/.dev.vars` (`LLM_API_KEY=…`). Plik jest w `.gitignore`.
4. Produkcja:
   ```bash
   npx wrangler login
   npx wrangler secret put LLM_API_KEY --cwd apps/worker   # wklej klucz, gdy Wrangler poprosi
   npm run deploy -w @pdf-insight/worker
   ```
5. W repozytorium GitHub ustaw zmienną `VITE_API_URL` na adres Workera
   (`https://pdf-insight-api.<konto>.workers.dev`) i uruchom ponownie workflow. Zamiast kroku 4
   można wdrażać Workera z GitHub Actions – zob. [Wdrożenie](#wdrożenie).

**Alternatywy** (bez zmian w kodzie, tylko konfiguracja w `wrangler.jsonc`):

- **Workers AI** (bez klucza, darmowy dzienny limit Cloudflare): `LLM_PROVIDER=workers-ai`,
  odkomentuj `"ai": { "binding": "AI" }`. Domyślny model: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
  Mniejsze okno kontekstu, więc dłuższe dokumenty są analizowane w częściach.
- **API zgodne z OpenAI** (np. Mistral, OpenAI): `LLM_PROVIDER=openai`,
  `LLM_BASE_URL=https://api.mistral.ai/v1` (tylko HTTPS), `LLM_MODEL=<model>`
  i sekret `LLM_API_KEY`.

Klucz nigdy nie trafia do frontendu, repozytorium ani logów. Bez klucza `/analyze` zwraca
`AI_NOT_CONFIGURED`, a interfejs pokazuje odpowiedni komunikat.

## Zmienne środowiskowe

| Zmienna                  | Gdzie                                                           | Opis                                                                                     |
| ------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `VITE_API_URL`           | `.env.local` lokalnie, zmienna repozytorium GitHub w CI         | Publiczny adres Workera. Trafia do bundla przeglądarki – **nigdy nie zawiera sekretów**. |
| `BASE_PATH`              | ustawiana automatycznie w CI                                    | Ścieżka GitHub Pages (`/<repo>/`).                                                       |
| `ALLOWED_ORIGINS`        | `apps/worker/wrangler.jsonc` (`vars`), lokalnie `.dev.vars`     | Lista domen dopuszczonych przez CORS, oddzielona przecinkami.                            |
| `LLM_PROVIDER`           | `apps/worker/wrangler.jsonc` (`vars`)                           | `gemini` (domyślnie), `openai` (API zgodne z OpenAI) lub `workers-ai`.                   |
| `LLM_MODEL`              | `apps/worker/wrangler.jsonc` (`vars`)                           | Nazwa modelu; puste = domyślny model dostawcy.                                           |
| `LLM_BASE_URL`           | `apps/worker/wrangler.jsonc` (`vars`)                           | Tylko dla `openai`: adres API (wymagane HTTPS).                                          |
| `LLM_MAX_CHARS_PER_CALL` | `apps/worker/wrangler.jsonc` (`vars`), opcjonalnie              | Maks. znaków tekstu w jednym wywołaniu (domyślnie 150 000 / 60 000 / 30 000).            |
| `LLM_API_KEY`            | `apps/worker/.dev.vars` lokalnie, `wrangler secret` w produkcji | Klucz dostawcy LLM. Nigdy we frontendzie ani w repozytorium.                             |

Pliki `.env*` (poza `.env.example`) i `.dev.vars` są wykluczone w `.gitignore`.

## Wdrożenie

Workflow [`ci.yml`](./.github/workflows/ci.yml) przy każdym pushu do `main`:

```
quality (lint › format › typecheck › test › bundel Workera)
  ├─ build (Vite, BASE_PATH=/<repo>/, CSP, 404.html)
  └─ deploy-worker (wrangler deploy – tylko gdy są sekrety Cloudflare)
po obu zadaniach: kontrola /health i CORS › deploy (GitHub Pages)
```

Pull requesty przechodzą tylko przez kontrole i build, bez wdrożenia.

**GitHub Pages (jednorazowo)**

1. _Settings → Pages → Build and deployment → Source:_ **GitHub Actions**.
2. _Settings → Secrets and variables → Actions → Variables:_ `VITE_API_URL` = adres Workera.
3. Uruchom nowy workflow (_Actions → CI/CD → Run workflow_), aby build dostał adres API.
   Brak adresu HTTPS, błędna odpowiedź Workera lub brak zgody CORS blokują publikację.
   Po publikacji sprawdź analizę PDF i eksport JSON. Sam endpoint `/health` nie wywołuje AI.

**Cloudflare Worker** – ręcznie:

```bash
npx wrangler login
npx wrangler secret put LLM_API_KEY --cwd apps/worker
npm run deploy -w @pdf-insight/worker
```

albo automatycznie z GitHub Actions – sekrety w _Settings → Secrets and variables → Actions →
Secrets_:

| Sekret                  | Skąd                                                                     |
| ----------------------- | ------------------------------------------------------------------------ |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare → My Profile → API Tokens → szablon „Edit Cloudflare Workers” |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare → Workers & Pages → Account ID                                |
| `LLM_API_KEY` (opcja)   | klucz dostawcy AI; przy każdym wdrożeniu trafia do sekretów Workera      |

Bez `CLOUDFLARE_API_TOKEN` zadanie `deploy-worker` kończy się komunikatem i niczego nie wdraża.
Domena demo (`https://batuhanyigitt.github.io`) jest już w `ALLOWED_ORIGINS`.

## Testy i jakość kodu

- **Vitest – 286 testów** w trzech projektach: `shared` (schematy, walidatory ISO, licznik zdań),
  `worker` (routing, CORS, nagłówki bezpieczeństwa, limity żądań i rozmiaru, kody błędów, filtr
  prompt injection z 20 wariantami ataków i przypadkami fałszywych alarmów, wykrywanie języka,
  prompty, ponowienie przy błędnej odpowiedzi, podział na części, weryfikacja kwot i dat,
  adaptery dostawców z atrapą `fetch`), `web` (klient API, odczyt i układ tekstu PDF, OCR,
  maszyna stanów, historia, formatowanie, konfiguracja, polityka CSP).
- Testy Workera używają atrapy dostawcy LLM – nie wymagają klucza ani sieci.
- **ESLint** (`strictTypeChecked`, React Hooks, jsx-a11y) i **Prettier** – CI odrzuca każde
  ostrzeżenie. Kod nie zawiera `any`, `console.log` ani `dangerouslySetInnerHTML`.
- Commity w konwencji **Conventional Commits** (`feat:`, `fix:`, `docs:`, `ci:`, `refactor:` …).

### Audyt przed oddaniem

| Obszar                         | Wynik                                                                                                                                                                                                                                                    |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript, ESLint, Vitest     | 0 błędów, 0 ostrzeżeń, 286/286 testów                                                                                                                                                                                                                    |
| Zależności                     | `npm audit`: 0 podatności                                                                                                                                                                                                                                |
| Sekrety                        | brak kluczy w drzewie, w historii Git i w buildzie (skan wzorców kluczy Google, OpenAI, GitHub, Slack, kluczy prywatnych)                                                                                                                                |
| Odczyt PDF (build produkcyjny) | poprawny komunikat dla: pliku innego niż PDF, pliku > 10 MB, PDF z hasłem, uszkodzonego PDF, pustych stron, zbyt krótkiego tekstu; poprawny odczyt: faktura EN, 60 stron (223 KB żądania), skan bez warstwy tekstowej (OCR), PDF testowy (OCR strony 11) |
| CSP                            | 0 naruszeń polityki podczas odczytu, podglądu, OCR i wywołania API                                                                                                                                                                                       |
| Responsywność i dostępność     | 360, 390, 768, 1024 i 1440 px: brak przewijania w poziomie, brak błędów w konsoli; axe-core (WCAG 2.1 AA + best practices): 0 naruszeń na każdym ekranie; pełna obsługa klawiaturą z widocznym fokusem                                                   |
| Prompt injection               | 20/20 wariantów wykrytych (m.in. zero-width, cyrylica, rozstrzelone litery, tagi czatu, FR/ES/TR), 0 fałszywych alarmów na zwykłym tekście umów; strona 4 PDF-a testowego oznaczona, reszta strony nietknięta                                            |
| Walidacja odpowiedzi AI        | poprawna odpowiedź → wynik zgodny ze schematem; zmyślone kwoty/daty i wartość z wstrzyknięcia → usunięte; niepoprawny JSON → 1 ponowienie i sukces; dwa błędy → `AI_INVALID_RESPONSE`; błędny język od modelu → poprawiony przez detekcję                |

## Zakres funkcjonalny

| ID   | Priorytet | Wymaganie                          | Status          |
| ---- | --------- | ---------------------------------- | --------------- |
| F-01 | MUST      | Wgrywanie PDF (drag & drop, 10 MB) | gotowe          |
| F-02 | MUST      | Odczyt tekstu (PDF.js)             | gotowe          |
| F-03 | MUST      | Podsumowanie 3–5 zdań              | gotowe          |
| F-04 | MUST      | Dane strukturalne + walidacja      | gotowe          |
| F-05 | MUST      | Widok, podgląd i eksport JSON      | gotowe          |
| F-06 | MUST      | Stany: ładowanie, błąd, pusty      | gotowe          |
| F-07 | MUST      | Publiczne demo na GitHub Pages     | pipeline gotowy |
| F-08 | SHOULD    | Długie dokumenty (fragmenty)       | gotowe          |
| F-09 | SHOULD    | Historia analiz (lokalnie)         | gotowe          |
| F-10 | COULD     | OCR skanów                         | gotowe          |

## Znane ograniczenia

- Analiza wymaga skonfigurowanego dostawcy AI; bez klucza Worker zwraca `AI_NOT_CONFIGURED`.
  Jakość wyników AI została sprawdzona na symulowanych odpowiedziach modelu i na prawdziwym
  tekście PDF-a testowego; ostateczna jakość podsumowania zależy od wybranego modelu.
- OCR obejmuje do 8 stron-skanów na dokument i może mylić znaki (np. pieczęcie, podpisy);
  wynik oznacza takie strony i zaleca porównanie z oryginałem. Strony powyżej limitu są
  wymieniane w `meta.pagesWithoutText`.
- Filtr prompt injection opiera się na wzorcach, więc nie wykryje każdej możliwej formy
  (np. parafrazy w nieobsługiwanym języku). Dlatego nie jest jedyną warstwą: izolacja
  w prompcie i weryfikacja danych działają niezależnie od niego.
- Origin `https://batuhanyigitt.github.io` jest wspólny dla wszystkich stron GitHub Pages tego
  konta. CORS nie chroni też przed klientami spoza przeglądarki – przed nadużyciem chronią limity
  żądań.
- Limit żądań binding `ratelimits` jest liczony w obrębie lokalizacji Cloudflare (nie globalnie)
  – wystarcza do ochrony przed nadużyciem pojedynczego klienta, ale nie jest ścisłym licznikiem.
- Weryfikacja dat działa dla dokumentów po polsku i angielsku (zapisy liczbowe i nazwy
  miesięcy). W innych językach daty nie są odrzucane, bo nazwy miesięcy nie byłyby rozpoznane;
  kwoty są weryfikowane niezależnie od języka.
