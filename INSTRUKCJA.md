# Instrukcja: jak samemu zmieniać grę

## Jak w ogóle zmienić plik
1. Wejdź na GitHubie w repozytorium i otwórz plik (ścieżki niżej).
2. Kliknij **ołówek** (Edit), popraw, kliknij **Commit changes**.
3. Render sam przebuduje grę (kilka minut). Obrazki i dźwięki dodajesz przez **Add file → Upload files** w odpowiednim folderze.

Zasada bezpieczeństwa: zmieniaj tylko to, co jest **między apostrofami** `'tak'` i liczby. Nie ruszaj przecinków i nawiasów.
Apostrof w środku tekstu pisz jako `’`. Jeśli coś się zepsuje, Render zostawi starą wersję działającą, a w GitHubie możesz cofnąć zmianę (History → Revert albo wklej stary tekst).

## Obrazki
| Co | Gdzie wrzucić | Uwagi |
|---|---|---|
| Logo studia na starcie | `client/grafika/logo-studia.png` | kwadrat, najlepiej 800×800, przezroczyste tło |
| Kadry komiksu | `client/grafika/komiks-1.png` … `komiks-5.png` | proporcje 8:5, np. 1280×800; możesz podmienić tylko niektóre |
| Ikona gry/aplikacji | `client/public/icon-180.png`, `icon-192.png`, `icon-512.png`, `icon-maskable.png` | te same nazwy i rozmiary |

Działają też `.jpg`, `.webp` i `.svg` (oprócz ikon).

## Dźwięki
Wrzuć plik do `client/sounds/` — pełna tabela nazw jest w [client/sounds/PRZECZYTAJ.md](client/sounds/PRZECZYTAJ.md).
Najważniejsze: `cutscenka-1..5` (finał), `komiks-1..5` (komiks), `logo` (animacja logo), `muzyka-menu`, `muzyka`, `muzyka-boss`.

**Dubbing w innym języku:** ta sama nazwa w podfolderze `client/sounds/en/`, `client/sounds/de/` albo `client/sounds/uk/`.
Na GitHubie nowy folder tworzysz tak: Add file → Create new file → wpisz `client/sounds/en/info.txt`, zapisz, potem wgraj tam pliki.

## Napisy i teksty
| Co | Plik |
|---|---|
| Komiks na początku | `client/ui/intro.ts` → lista `PANELS` |
| Napisy w finale | `client/render/cutscene.ts` → `CAPTIONS` |
| Napisy końcowe i nazwa studia | `shared/credits.ts` |
| Nazwy broni, motocykli, karpi, bossów, lokacji, osiągnięć, czapek | `shared/data.ts` |
| Billboardy przy drodze | `client/render/world.ts` → `BILLBOARDS` |
| Poradnik | `client/ui/guide.ts` |
| Misje dnia (treść, cele, nagrody) | `shared/missions.ts` |
| Rzadkie boosty | `shared/data.ts` → `RARES` |
| „Co nowego” | `shared/changelog.ts` |
| Menu, przyciski, komunikaty | `client/main.ts` |

## Tłumaczenia
Pliki `shared/lang/en.json`, `de.json`, `uk.json` to pary `"po polsku": "w obcym języku"`.
- Poprawiasz tłumaczenie: zmień tylko prawą stronę.
- **Zmieniłeś polski tekst w grze?** Zmień tak samo lewą stronę w trzech plikach, inaczej ten napis zostanie po polsku.
- `{0}`, `{1}` to miejsca na liczby i nicki — muszą zostać po obu stronach.
- Ogłoszenia właściciela i „Co nowego” nie są tłumaczone.

## Liczby (balans i wygląd) — `shared/data.ts`
| Lista | Co w niej ustawisz |
|---|---|
| `WEAPONS` | ceny, obrażenia, szybkostrzelność, magazynek |
| `BIKES` | ceny, pancerz, zwrotność |
| `ENEMIES`, `VEHICLES`, `BOSSES` | życie, prędkość, nagrody |
| `LEVELS` | lokacje, fale, kolory nieba i drogi |
| `PAINTS`, `TONES` | kolory do wyboru (`0xff0000` = czerwony, jak w HTML `#ff0000`) |
| `CURSES` | premie za klątwy (`.25` = +25%) |

Kolory menu: pierwsza linia z `:root` w `client/ui/style.css`.
Wygląd modeli 3D (karpie, motory) to `client/render/models.ts` — to już trudniejsze, tu lepiej poproś.

## Czego nie ruszać
- `shared/sim/` i `server/` — zasady gry i serwer.
- Haseł (`OWNER_PASSWORD`, `DATABASE_URL`) **nigdy** nie wpisuj w plikach; są tylko w ustawieniach Rendera.

## Napisy końcowe i kontakt
Plik `shared/credits.ts`: lista `CREDITS` (kto za co) i `CONTACT` (adres e-mail w grze).

## Zgłoszenia od graczy
Gracz wysyła je przyciskiem „Zgłoś błąd / pomysł”. Czytasz je i usuwasz w panelu `/owner.html` (sekcja „Zgłoszenia od graczy”, mieści 200 najnowszych).

## Google (żeby gra się wyszukiwała)
1. Wejdź na https://search.google.com/search-console i zaloguj się kontem Google.
2. „Dodaj usługę” → typ **Prefiks adresu URL** → `https://carpageddon-ek2v.onrender.com/`
3. Wybierz weryfikację **Plik HTML**, pobierz plik `google….html`.
4. Wrzuć go na GitHuba do folderu `client/public/` i poczekaj, aż Render skończy wdrożenie.
5. Kliknij „Zweryfikuj”. Pliku potem nie usuwaj.
6. „Mapy witryn” → wpisz `sitemap.xml` → Prześlij.
7. „Sprawdzenie adresu URL” → wklej adres gry → „Poproś o zindeksowanie”.

Trwa to od kilku dni do kilku tygodni. Pomagają linki do gry z innych stron (YouTube, TikTok, Discord).
Adres gry jest wpisany w `client/index.html`, `client/public/robots.txt` i `sitemap.xml` — przy zmianie domeny popraw go w tych trzech plikach.

## Darmowa grafika, muzyka i dźwięki
Najpierw sprawdź licencję konkretnego pliku. **CC0** = bierz i nie podpisuj. **CC-BY** = dopisz autora w `shared/credits.ts`.
Unikaj „NC” i „tylko do użytku osobistego”.

| Co | Gdzie | Licencja |
|---|---|---|
| Modele 3D | https://kenney.nl/assets · https://quaternius.com | CC0 |
| Modele 3D (pojedyncze) | https://poly.pizza | różne, zwykle CC-BY |
| Muzyka | https://pixabay.com/music | licencja Pixabay, bez podpisu |
| Muzyka | https://incompetech.com | CC-BY |
| Muzyka i dźwięki | https://opengameart.org (filtr CC0) | różne |
| Efekty | https://kenney.nl/assets (kategoria Audio) | CC0 |
| Efekty | https://freesound.org (filtr CC0, wymaga konta) | różne |

- **Modele** wrzucasz do `client/modele/` (nazwy w `client/modele/PRZECZYTAJ.md`).
- **Muzykę i efekty** do `client/sounds/` (nazwy w `client/sounds/PRZECZYTAJ.md`), np. `muzyka-menu.mp3`, `muzyka.mp3`, `muzyka-boss.mp3`, `boom.mp3`.
- Własne modele możesz zrobić w https://www.blockbench.net (w przeglądarce) lub Blenderze i zapisać jako `.glb`.

## Kopia zapasowa
Panel → „Pobierz kopię danych” zapisuje plik, „Wgraj kopię” go przywraca (niczego nie kasuje).
