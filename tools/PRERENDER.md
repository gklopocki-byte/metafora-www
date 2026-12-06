# Prerender: osobne strony dla Google i botów AI (tools/prerender.mjs)

Wdrożone lokalnie 30.11.2026 (Z-261130-05), wariant A z `PRERENDER_PLAN.md`. Na serwer nic nie wysłano.

## Co powstaje (wszystko generowane, nie edytować ręcznie)
- `projekt/<id>/index.html` – jedna strona na każdy widoczny projekt z `assets/projekty.js` (bez `x:1`); dziś 55.
- `pracownia/ proces/ woodgood/ zespol/ media/ filmy/ kontakt/` (po `index.html`) – widoki stałe.
- `404.html` (z menu, `noindex`), `sitemap.xml` (strona główna, widoki, projekty, polityka; `lastmod` = dzień ostatniej zmiany treści strony), `llms.txt` (nagłówek zostaje, sekcje „Strony” i „Projekty” są generowane).
- w `index.html` blok `<!--PRERENDER:START-->…<!--PRERENDER:END-->` z `<noscript>` (linki do wszystkich stron dla botów bez JavaScriptu).
- `tools/prerender-stan.json` – podpis danych wejściowych i daty `lastmod` (zostaje w repo).
Każda strona ma: własny `<title>`, meta description, canonical na siebie (`https://metaforaarchitekci.pl/…`), `og:*` i `twitter:*` (okładka projektu), JSON-LD (`CreativeWork` + `BreadcrumbList`; widoki: `WebPage`/`ContactPage` + `BreadcrumbList`), pełną treść w `#view`, menu i stopkę.

## Jak to działa
Skrypt uruchamia serwer statyczny w procesie, otwiera w Google Chrome (puppeteer-core, bez okna) kopię `index.html` z `<body data-view="">` i prawdziwym `site.js`, a wyrenderowany kod `#view`, menu i stopki przechwytuje w momencie zapisu (bez późniejszych zmian DOM). Logika renderowania nie jest duplikowana. Adresy zasobów są od korzenia (`/p/…`, `/img/…`), bez `<base>`. Linki `#p-<id>` i `#o-nas` itd. w statycznym HTML zamieniane funkcją `staticHref` z `site.js` na `/projekt/<id>/`, `/pracownia/` …; pozostałe (`#prace…`, `#indeks`) na `/#prace…` (SPA).

## Zmiany w site.js (minimalne)
- `const ROOT` – `""` na SPA (index.html), `"/"` na stronach statycznych (`body[data-view]`); używana przy `src`, `srcset`, `poster`, `data-th`, `fetch(map/…)`, `kontakt.php`.
- `route()`: pierwsze wywołanie na stronie statycznej bez `#hash` nie nadpisuje `#view` (dane `LB`, lightbox, nawigacja ustawiają się normalnie); `data-view="404"` – bez routingu.
- Na stronach statycznych kliknięcie linku `#…` prowadzi pod prawdziwy adres (`window.__metafora.staticHref`). `/#p-…` i cała nawigacja SPA działają jak dotąd.

## Użycie (po każdej synchronizacji galerii lub zmianie projekty.js / site.js)
```
npm install --prefix tools                      # raz na komputerze (sharp, puppeteer-core)
node tools/obrazy.mjs && node tools/prerender.mjs
node tools/prerender.mjs --check                # nic nie zapisuje; kod 1 = prerender nieaktualny
node tools/prerender.mjs --tylko=<id>           # jeden projekt (bez sitemap/llms)
```
Przebieg ok. 4 s (55 projektów + 7 widoków), drugi przebieg nic nie zapisuje (pliki bez zmian zostają nietknięte, więc FTP wyśle tylko różnice). Nowy projekt w `projekty.js` dostaje stronę, wpis w sitemap i llms.txt bez ręcznej pracy. Projekt, któremu dopisano `x:1`, traci stronę: katalog `projekt/<id>/` jest PRZENOSZONY do `_tymczasowa/_stare/<RRMMDDGGMM>_prerender_projekt_<id>` (nic nie jest kasowane) i znika z sitemap.
Jeśli zmienisz `site.js`, `site.css`, `projekty.js`, `warianty.js`: podbij `?v=` w `index.html` (jedno miejsce) i uruchom prerender – numer wersji trafia do wszystkich stron z szablonu `index.html`.
Chrome: domyślnie `/Applications/Google Chrome.app`; inna ścieżka – zmienna `CHROME_PATH`.

## Test
```
python3 -m http.server 8765 --bind 127.0.0.1     # w katalogu repo; po teście zakończyć proces
node tools/prerender-test.mjs [baza] [adresy…]    # status, h1, obrazy, konsola, HTML bez JS, nawigacja SPA z podstrony, lightbox
```

## Wysyłka (do ustalenia przed 6.12)
Workflow `.github/workflows/deploy-tymczasowa.yml` wysyła tylko `_tymczasowa/` – nie obejmuje nowych katalogów. Dla domeny głównej wysyłka musi objąć: `index.html`, `404.html`, `projekt/`, `pracownia/`, `proces/`, `woodgood/`, `zespol/`, `media/`, `filmy/`, `kontakt/`, `sitemap.xml`, `llms.txt`, `.htaccess` i wykluczyć `tools/` (w tym `node_modules`), `_tymczasowa/`, `.git`, `.github`, `README.md`.

## Co przestawić w dniu startu (patrz START_6_12.md)
`noindex` jest tylko w `index.html` (szablon) – zdejmuje się go tam i uruchamia `node tools/prerender.mjs`, który przenosi zmianę na wszystkie nowe strony. `404.html` zostaje `noindex`.

## Wersja angielska (6.12.2026, Z-261206-06)
Prerender buduje także `/en/…`, gdy `tools/en/config.json` ma `"aktywne": true` (domyślnie `false` – strona polska bez zmian). Słownik tekstów: `tools/en/slownik.json`; komendy `--slownik`, `--slownik-plik=`; brak tłumaczenia zatrzymuje budowanie (kod 4, nic nie zapisane). Pełny opis: `tools/EN.md`.
