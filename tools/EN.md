# Wersja angielska strony (Z-261206-06)

Jedno źródło kodu: `assets/site.js` renderuje obie wersje. Polskie teksty zapisane w szablonach są **kluczami słownika**; angielskie wartości leżą w `tools/en/slownik.json`. Synchronizacja GALERII (zmienia `assets/projekty.js`, `assets/warianty.js`, zdjęcia `p/`) tych plików nie rusza.

## Jak to działa
- Adresy lustrzane: `/en/` (strona główna i widoki po #hash: `/en/#prace/architektura/domy`, `/en/#indeks`), `/en/pracownia/`, `/en/proces/`, `/en/woodgood/`, `/en/zespol/`, `/en/media/`, `/en/filmy/`, `/en/kontakt/`, `/en/projekt/<id>/` (wszystkie widoczne projekty), `/en/polityka-prywatnosci.html`, `/en/404.html`. Slugi zostają polskie (jeden adres = jeden odpowiednik).
- `<html lang="en">` w szablonie => `site.js` czyta słownik z `assets/en-slownik.js` (generowany z `slownik.json`) i podstawia teksty w czasie działania. Ta sama logika służy `tools/prerender.mjs`, który zapisuje statyczne strony `/en/…` (title, description, og, JSON-LD z `inLanguage: "en"`, canonical na siebie, hreflang pl / en / x-default na obu wersjach, sitemap z adresami EN i `xhtml:link`).
- Przełącznik PL | EN stoi w górnym pasku (`#lang`, w `.hdr-r`), na komputerze i telefonie; prowadzi do odpowiednika tej samej podstrony (także dla widoków po #hash).
- Funkcje w `site.js`: `T(tekst, {zmienne}, etykieta)` – HTML (dopuszczalne `<b> <i> <em> <br> <span class="nw">`), `Tt(...)` – tekst zwykły (atrybuty, dane), `TP(n,"pozycja","pozycje","pozycji")` – liczba mnoga (po angielsku „item|items”). Dane projektów (`projekty.js`) są tłumaczone po polach (`trProj`), każdy akapit opisu osobno.
- Liczby w EN: zapis dziesiętny z kropką, tysiące z przecinkiem, „ok.” bierze wartość ze słownika (wpis `ok.` = `approx.`); ciągi złożone wyłącznie z liczb i jednostek (np. „ok. 692 m²”, „38,5 m²”, „2008–2010”) tłumaczą się same i nie wchodzą do słownika. Twarde spacje po polsku (a/i/o/w/z) nie występują w tekstach EN (EN nie używa polskiego `nb()`).

## Plik konfiguracyjny `tools/en/config.json`
- `"aktywne": false` (stan domyślny w repo): polska strona jest identyczna jak dotąd (bez przełącznika i hreflang), wersja EN **nie jest budowana**. Bezpieczne do `main`.
- `"aktywne": true`: buduje `/en/…`, dodaje przełącznik i hreflang do polskich stron, aktualizuje sitemap i `llms.txt`. Wymaga kompletnego słownika.

## Praca ze słownikiem
```
node tools/prerender.mjs --slownik     # zbiera WSZYSTKIE teksty (widoki, projekty, szablon, polityka, 404…) i aktualizuje tools/en/slownik.json + slownik.tsv
                                       # nowe teksty = wpis z pustym "en"; zmieniony polski tekst = nowy wpis, stary ląduje w "nieaktualne" (z podpowiedzią przy nowym)
node tools/prerender.mjs               # buduje PL (+ EN, jeśli aktywne); brak tłumaczenia => lista braków, kod 4, NIC nie jest zapisane
node tools/prerender.mjs --check       # kontrola aktualności (PL; przy aktywnym EN także słownik: puste pozycje, błędy zapisu, brak stron EN)
node tools/prerender.mjs --slownik-plik=/ścieżka/inny.json   # np. słownik testowy z oznaczeniem „[EN]”
```
Każda pozycja `slownik.json`: `id`, `grupa`, `gdzie` (miejsca użycia), `pl` (oryginał = klucz, nie zmieniać), `en` (do wpisania), `uwaga`. `slownik.tsv` to ten sam słownik do porównania obok siebie w arkuszu (tylko do odczytu; tłumaczenia wpisuje się w JSON).

### Zasady wpisywania `en`
- pusty `""` = brak tłumaczenia (zatrzymuje budowanie EN); `"="` = bez zmian (nazwiska, adresy, numery rejestrowe, nazwy własne).
- zachowaj znaczniki HTML (`<br>`, `<b>`, `<a href="…">`…) i symbole `{n}`, `{a}`… dokładnie jak w oryginale (kontrola: `lintEntry`);
- liczba mnoga: `item|items` (forma dla 1 | forma dla pozostałych);
- liczby po angielsku (38.5, 5,000.00), zamiast „ok.” pisz „approx.”, bez polskich twardych spacji;
- nie używaj `<`, `>`, `&` poza znacznikami z oryginału (`&` dozwolone, gdy jest w oryginale).
- Strony `title/description` składają się z kilku fragmentów (np. „tytuł · typ · miejsce · rok – opis”); fragment „z dorobku architektów zespołu…” musi sensownie kończyć zdanie po myślniku.

### Kontrola przy budowaniu
Kluczem jest polski tekst, więc: nowy projekt (nowe pola), zmieniony polski opis albo nowy tekst w kodzie => brak klucza => budowanie EN zatrzymane z listą braków (`[miejsce] tekst`). Stare tłumaczenie zmienionego oryginału nigdy nie zostanie użyte po cichu. Gdy ktoś zbuduje stronę z niekompletnym słownikiem, a `aktywne` jest `true`, nie powstaje żaden plik.

## Test z oznaczeniem „[EN]”
Skopiuj repo (bez `p/`), ustaw `aktywne: true`, podstaw słownik z wartościami `[EN] <polski>` (liczby: kropka, „approx.”) i uruchom `node tools/prerender.mjs`. Skan DOM stron EN: żaden tekst bez „[EN]” poza nazwami własnymi (WoodGood, nazwiska, adresy, DOIA RP, tagline „In love with life in architecture”), jedyne wyjątki to wpisy „=” i teksty liczbowe.

## Publikacja
1. Uzupełnij `slownik.json` (inny agent), sprawdź (osobny agent), 2. `"aktywne": true`, `node tools/prerender.mjs` (kod 0), `node tools/prerender.mjs --check`, 3. wysyłka obejmuje: `en/`, `assets/` (w tym `en-slownik.js`), polskie strony przebudowane (przełącznik, hreflang), `sitemap.xml`, `llms.txt`. `en/.htaccess` ustawia 404 dla `/en/`. Na `new.metaforaarchitekci.pl` nagłówek `X-Robots-Tag: noindex` działa jak dotąd; canonical i hreflang wskazują domenę główną.
Do `main` (domena główna) wersja EN nie powinna trafić, dopóki Grzegorz tego nie zdecyduje – `aktywne: false` na `main` zostawia stronę polską bez zmian.

## Skrypty testowe
`tools/en-skan.mjs` (skan DOM: teksty bez „[EN]”, błędy konsoli), `tools/en-test-przelacznik.mjs` (przełącznik w obie strony na 1440 i 375 px, zrzuty menu, komunikaty formularza bez wysyłki). Oba uruchamiaj na kopii repo z aktywną wersją EN (patrz nagłówki plików).
