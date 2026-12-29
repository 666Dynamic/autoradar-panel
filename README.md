# AutoRadar panel

Panel AutoRadar na GitHub Pages: https://666dynamic.github.io/autoradar-panel/

Podstrony: Start, Auto1, Dania (Auto Midt), Wycena, Moje auta, Ogłoszenia.

Start: stan nocy i karty „Najwięcej na Auto1” i „Najwięcej w Danii” (top 5 modeli, marek i typów z dzisiejszej listy Auto1 i Auto Midt; generacje modelu liczone razem, `src/lib/statystyki.ts`).

Dane z nocy czyta po zalogowaniu z prywatnego schowka Supabase `dane` (podpisane linki; publiczna migawka wyłączona 15.11):
- `data.json` (Auto1, ok. 6 MB): tylko Start, Auto1, Moje auta i Ogłoszenia;
- `szczegoly.json`: zdjęcia i wyposażenie, przy pierwszym otwarciu okna auta;
- `dania.json` i `dania/<VIN>/`: krok Danii.

Skaner i noc są w repozytorium `AutoRadar` (`docs/STATE.md`).

## Logowanie i Moje auta (Supabase)

Cały panel jest za jednym wspólnym hasłem (konto `panel@autoradar.app` w projekcie Supabase `autoradar`, Frankfurt, darmowy plan).
- Hasło ustawia albo zmienia właściciel: `sh skrypty/ustaw-haslo.sh` (wpisuje je w terminalu, nikt inny go nie widzi). Zakładanie nowych kont jest wyłączone.
- Moje auta: tabele `moje_auta` (z szkodami i transportem), `zdjecia` (oraz stara `koszty` tylko do odczytu historii) i prywatny schowek `moje-auta` (zdjęcia zmniejszane w przeglądarce do 2000 px). Schemat: `supabase/migrations/`. Bez zalogowania baza nic nie zwraca (RLS).
- Klucz w `src/lib/supabase.ts` jest publiczny z założenia; klucz serwisowy i hasło bazy nigdy nie trafiają do repo.
- Dane nocy leżą w prywatnym schowku `dane`; bez zalogowania niedostępne.
- Darmowy projekt usypia się po 7 dniach bez ruchu: `.github/workflows/supabase-ping.yml` pinguje go codziennie.
- Kopia na T7: `python3 skrypty/kopia-moje-auta.py <folder>` (wołana przez `tools/kopia-na-t7.sh` w repo AutoRadar).
- Zmiana schematu: nowy plik w `supabase/migrations/`, potem `npx supabase db push`.

## Praca

```bash
npm ci
npm run dev    # podgląd na http://localhost:5179/autoradar-panel/
npm test       # testy funkcji z src/lib i test na dzisiejszych danych
npm run lint
npm run build
```

Podgląd czyta lokalną kopię danych z `public/test-dane/` (`.env.local`: `VITE_DANE=http://localhost:5179/autoradar-panel/test-dane/data.json`). Kopię odśwież z migawki: `data.json`, `szczegoly.json`, `dania.json`. Katalog jest wyłączony z gita.

Test „prawdziwe dane” bierze `public/test-dane/`, a gdy jej nie ma (GitHub Actions), pobiera pliki z migawki. Test sprawdza:
- polskie nazwy paliw, skrzyń i aukcji;
- różnicę = Otomoto − cena;
- powód braku porównania;
- link mobile.de dla każdego porównanego auta z Danii.

Nowy kod z nocy bez tłumaczenia zatrzymuje publikację.

## Publikacja

Push na `main` uruchamia `.github/workflows/pages.yml`: lint → testy → build → GitHub Pages. Przed pushem sprawdź zmianę w podglądzie na komputerze i telefonie.

## Kod

Dodanie podstrony:
1. plik w `src/pages/`;
2. wpis w `src/components/app-sidebar.tsx` (`STRONY`);
3. leniwy import i warunek w `src/App.tsx`.

Dania używa tej samej tabeli i okna co Auto1 (`src/pages/auto1.tsx`, `src/components/okno-auta.tsx`): bez osobnych komponentów.

| Plik | Co zawiera |
| --- | --- |
| `src/lib/auta.ts` | etykiety (paliwo, skrzynia, aukcje, kolory, powody), wyszukiwanie, sortowanie |
| `src/lib/dania.ts` | `dania.json` → ten sam kształt co Auto1 |
| `src/lib/mobile.ts` | link mobile.de; numery modeli z `mobile-modele.json` i `DODATKOWE` (`www.mobile.de/consumer/next/api/model-options/<marka>`) |
| `src/lib/ostrzezenia.ts` | „1 oferta”, „skrzynia?” |
| `src/lib/paczka.ts` | ZIP ze zdjęciami i Excel |
| `src/lib/ogloszenia.ts` | wzory postów |

### Moje auta: jak działa okno auta (od 29.12, makieta zatwierdzona przez właściciela)
Plik `src/components/okno-mojego-auta.tsx`. Nowe auto: trzy kroki (Dane, Stan, Zdjęcia), „Zapisz” na każdym. Zapisane auto: zakładki Podsumowanie (tylko do czytania), Dane, Stan, Zdjęcia; przycisk na dole to „Zamknij”, a po zmianie „Zapisz”. Okno ma stały rozmiar, przewija się tylko treść. Zamknięcie z niezapisanymi zmianami pyta „Zapisać zmiany?”.

Zasada właściciela: tylko gotowe komponenty shadcn (`src/components/ui`), bez własnych odpowiedników. Pola formularza są w `src/components/pola.tsx` (Field, InputGroup, Calendar, Command), kafelki z liczbą i listy „nazwa – wartość” w `src/components/liczby.tsx` (wspólne z oknem Auto1). Na telefonie pola mają wysokość przycisków (`max-md:h-10` w `ui/input`, `ui/select`, `ui/input-group`). Przy `shadcn add` nie nadpisuj istniejących plików.
- **1. Dane:**
  - Skąd auto: Auto1 / Inna aukcja / Handlarz / komis / Prywatnie / Inne. Przy Auto1 pole „Numer Auto1” wypełnia dane z nocnego skanu.
  - VIN rozpoznawany za darmo, bez serwisów (`src/lib/vin.ts`): marka zawsze, model i rocznik dla grupy VW, model dla Mercedesa. Gdy kod pasuje do dwóch modeli, są przyciski wyboru.
  - Marka i model z listy z wyszukiwaniem (`src/lib/marki.ts`), reszta z list. Moc i przebieg wpisuje się cyframi, kropki dochodzą same.
  - Daty (zakup, przyjazd, wystawienie, po sprzedaży też sprzedaż): wpis „8.11” albo kalendarz z wyborem miesiąca i roku.
  - Ceny z groszami, €/zł wybierane osobno w każdym polu: zakup, transport, każda szkoda, sprzedaż. Sumy z różnych walut i zysk liczą się kursem NBP z nocnego skanu. Pola: zakup, transport, razem, Rynek (średnia najtańszych ofert; tylko gdy auto z Auto1 jest w ostatnim skanie), cena, za którą chcę sprzedać, link do ogłoszenia.
- **2. Stan:** szkody (opis, kwota, opcjonalne zdjęcie), lakier, notatki.
- **3. Zdjęcia:** grupy Sprzedawca / Moje / Inne, dowolna liczba. Kliknięcie powiększa, przytrzymanie i przesunięcie zmienia kolejność, upuszczenie na zakładce zmienia grupę, × usuwa (z potwierdzeniem). Nowe zdjęcia idą zawsze za ostatnie w grupie; kolejną porcję można dorzucić w trakcie wgrywania. Nowe auto zapisuje się samo przy pierwszym zdjęciu.
- **Kosz** w stopce usuwa auto ze zdjęciami (z potwierdzeniem).
- Okno ofert otwarte z „Rynku” nie ma „Kupiłem” (`bezZakupu`), żeby nie dodać auta drugi raz.
- Migracja `20261110120000_dodaj_auto_3_kroki.sql`: stare koszty przeszły do „Transport” i do szkód (tylko w walucie auta); tabela `koszty` zostaje jako zapis historyczny.

### Okno auta Auto1 i Danii (od 11.11)
- Jedno okno, ten sam układ: przyciski Otomoto / mobile.de / Kupiłem (Auto1 dodatkowo „Auto1” i „Raport”), linijka „Sprawdź auto”, blok „Post” z wzorami właściciela (`ogloszenieZAuto1` w `src/lib/ogloszenia.ts`, `doOgloszenia` w `src/lib/dania.ts`). Przycisku „Zrób ogłoszenie” nie ma.
- „Sprawdź auto” (`src/lib/sprawdz.ts`): Dania po VIN: Przeglądy DK (Færdselsstyrelsen), Tjekbil, Nummerplade, carVertical. Auto1 nie podaje VIN-u w skanie, więc tylko carVertical bez numeru. W Moich autach linki pod polem VIN. Panel niczego z tych stron nie pobiera.
