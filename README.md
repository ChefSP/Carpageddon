# 🐟 CARPAGEDDON: Droga do Piekła

24 grudnia, 4:00. Ze wszystkich wanien w gminie Wąchock zniknęły karpie. Ty masz motocykl i pistolet dziadka.

## Gdzie to działa
Gra stoi na Render (ustawienia w `render.yaml`). Po każdym commicie na GitHubie Render sam ją przebudowuje.
Darmowy plan usypia serwer po 15 minutach bez ruchu (pobudka trwa około minuty) i kasuje pliki — dlatego konta i ranking są w bazie.

## Baza danych i panel właściciela
1. W [Neon](https://neon.com) załóż projekt (darmowy) i skopiuj *connection string* (`postgresql://…`).
2. W Render: usługa carpageddon → **Environment** → dodaj:
   - `DATABASE_URL` — ten connection string,
   - `OWNER_PASSWORD` — Twoje długie hasło do panelu (min. 12 znaków).
3. Zapisz i wdróż. W logach powinno być `Baza: Postgres`.

Panel: `https://twoja-gra.onrender.com/owner.html` — liczba kont, kto online, wejścia i gry, pokoje, ogłoszenie i linki w menu, łuski, reset hasła, blokady, ranking.

**Tych dwóch wartości nigdy nie wpisuj w kod ani na GitHuba.** Baza przechowuje nick, skrót hasła (scrypt) i postęp.

## Sterowanie
WASD jazda · mysz celowanie i ogień · Spacja skok (przeskakuj przeszkody i fale uderzeniowe!) · Shift szarża (unik i taran, ładuje się sam i za zabicia) · G bombka ·
**Telefon:** trzymaj poziomo; lewy kciuk jedzie, przyciski z prawej, strzela samo (dotknij celu, żeby celować ręcznie).

1–6 / Q E / kółko broń · R przeładowanie · PPM lub C spojrzenie w tył · H klakson · Esc pauza

## Kody testowe (tylko solo)
Klawisz `` ` `` (pod Esc): BOG, AMMO, FALA, BOSS1–4, LVL1–7, ZLOTY, HP10, KASA, ODBLOKUJ, MLOT, SILACZ, FINAL. Gra z kodami nie zapisuje łupów ani rekordów.

**Skoki:** przeskoczona przeszkoda daje punkty, a szlaban na całą drogę — więcej.

**Rzadkości:** drop „Ręka jak młot” (motocykl bije sam) i mini-boss Karp Dźwigar.

**Odrodzenie:** po pokonaniu Króla Karpi (UPGRADES) zaczynasz od nowa na trudniejszym poziomie. W co-opie liczy się poziom gospodarza.

**Pełny gaz:** trzymaj W przy przednim limicie — świat przyspiesza, punkty rosną, przeszkody lecą szybciej.

## Nowości 1.5
- **Wyzwanie dnia:** ta sama trasa dla wszystkich (liczona z daty, czas polski), ten sam sprzęt, ranking tylko dla zalogowanych. Kody są wyłączone.
- **Czapki i skórki:** w GARAŻU, za osiągnięcia i poziomy odrodzenia (`shared/data.ts`: `HATS`, `SKINS`).
- **Poradnik:** przycisk w menu głównym (`client/ui/guide.ts`).
- **Powrót do pokoju:** po zerwaniu sieci serwer trzyma Twoje miejsce przez 3 minuty.

## Nowości 1.7
- **Intro:** „dotknij, aby zacząć”, animacja logo, komiks za pierwszym razem (potem przycisk „Komiks”).
- **Języki:** `shared/lang/*.json`. **Powiadomienia:** włączane w ustawieniach; klucze tworzą się same i leżą w bazie.
- **Tryb foto** i ustawienia są w pauzie.
- Jak zmieniać grafiki, dźwięki i napisy: **[INSTRUKCJA.md](INSTRUKCJA.md)**.

## Nowości 1.6
- **Znajomi:** zakładka w menu, tylko dla kont.
- **Klątwy:** przed startem (w co-opie wybiera gospodarz), więcej łusek; w wyzwaniu dnia wyłączone. Wartości: `shared/data.ts` → `CURSES`.
- **Mistrz dnia:** zwycięzca wczorajszego wyzwania dostaje koronę i 500 łusek.
- **Co-op:** emotki (7, 8, 9, 0 / przyciski) i pokazywanie celu (V / środkowy przycisk / 🎯).
- **Napisy końcowe:** po finale i pod przyciskiem „Twórcy”; treść w `shared/credits.ts`.
- **Panel:** wydarzenie z mnożnikiem łusek, łuski dla wszystkich, wiadomość i szczegóły gracza, wylogowanie, zamykanie pokoju, wyłączanie rejestracji, kopia danych bez haseł.

## Aplikacja i ikona
- Android (Chrome): menu ⋮ → „Zainstaluj aplikację” albo przycisk w grze.
- iPhone (Safari): Udostępnij → „Do ekranu początkowego”.
- Komputer (Chrome/Edge): ikona instalacji w pasku adresu.

Własna ikona: podmień `client/public/icon-180.png`, `icon-192.png`, `icon-512.png`, `icon-maskable.png` na swoje kwadratowe PNG o tych samych nazwach i rozmiarach (w maskable zostaw margines ok. 10% z każdej strony).

## Co jest w grze
- **Tryby:** Droga do Piekła (7 lokacji, 4 bossów), Niekończąca Wigilia, Parada Bossów (po pokonaniu pierwszego bossa). Co-op do 4 graczy.
- **13 rodzajów karpi**, 3 typy pojazdów, **4 bossów po 3 fazy**, 6 broni i bombki.
- **Postęp:** łuski, 4 motocykle, lakiery, 8 ulepszeń, osiągnięcia; w trakcie gry wybór 1 z 3 bonusów po fali.
- **Co-op:** powalonego kolegę podnosisz, stając obok.
- Kilka sekretów. Podpowiedź: dziadek grał na konsoli, babcia robi chrzan, a logo lubi być klikane.

## Zmienianie gry
- **Dźwięki i Twój głos w finale:** `client/sounds/PRZECZYTAJ.md`.
- **Changelog:** `shared/changelog.ts` (pierwszy wpis to aktualna wersja).
- **Bronie, karpie, bossowie, lokacje:** `shared/data.ts`.

Na własnym komputerze (opcjonalnie):

    npm install
    npm run dev      # serwer + Vite na http://localhost:5173
    npm test         # boty, wyzwanie dnia i sprawdzenie typów
    node tests/net.mjs   # po npm run build: pokoje i ranking

## Architektura
    shared/data.ts    wszystkie bronie, karpie, bossowie, lokacje, ulepszenia
    shared/sim/       cała logika gry (bez grafiki) — ta sama dla solo i serwera
    server/           pokoje, pętla 60 Hz, konta i panel (api.ts), baza (store.ts)
    client/net/       LocalSession / NetSession (predykcja motocykla + interpolacja)
    client/render/    modele proceduralne, sceneria, efekty
    client/audio/     syntezowane dźwięki i muzyka (WebAudio)
    client/main.ts    menu, HUD, sterowanie

Nowy karp: wpis w `ENEMIES`, zachowanie w `sim/enemies.ts`, dodatki wizualne w `render/models.ts`, potem dopisz go do `pool` lokacji.

## Znane ograniczenia
- Powrót do pokoju nie przetrwa restartu serwera (np. po wgraniu nowej wersji).
- Wynik wyzwania dnia zgłasza przeglądarka, więc da się go sfałszować. Właściciel może wyczyścić ranking w panelu.
- Postęp liczy gra w przeglądarce, więc ktoś obeznany może dopisać sobie łuski — przy grze ze znajomymi to nie przeszkadza.
- Wszystkie modele i dźwięki powstają w kodzie. Biblioteki: three.js, ws i pg (MIT).
