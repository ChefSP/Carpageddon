# 🐟 CARPAGEDDON: Droga do Piekła

24 grudnia, 4:00. Ze wszystkich wanien w gminie Wąchock zniknęły karpie. Ty masz motocykl i pistolet dziadka.

## Uruchomienie

**Solo, bez instalowania czegokolwiek:** otwórz `dist/carpageddon-solo.html` w Chrome, Edge lub Firefox.

**Multiplayer:** zainstaluj Node.js 18 lub nowszy, a potem w folderze gry:

    node dist/server.js          (w Windows: dwuklik na start.bat)

Otwórz http://localhost:3000 → MULTIPLAYER → załóż pokój i podaj znajomym 4-znakowy kod.

- **Ta sama sieć Wi‑Fi:** znajomy otwiera `http://<twoje-IP>:3000` (zapora może zapytać o zgodę).
- **Przez internet:** uruchom serwer na dowolnym hostingu Node z obsługą WebSocket albo wystaw port 3000 tunelem. Inny port: zmienna `PORT`. Konta i ranking bez bazy zapisują się w `data/db.json` (`DATA_DIR`).

## Publiczny serwer na Render (gra z linku)
1. Wrzuć zawartość tego folderu (bez `node_modules` i `dist`) do nowego repozytorium na GitHubie.
2. W Render: **New → Blueprint** i wskaż to repozytorium. Ustawienia są w `render.yaml`.
3. Po zbudowaniu dostaniesz adres `https://…onrender.com` — wyślij go znajomym.

Darmowy plan usypia serwer po 15 minutach bez ruchu (pobudka trwa około minuty) i kasuje pliki — dlatego **konta i ranking potrzebują bazy**.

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

**Pełny gaz:** trzymaj W przy przednim limicie — świat przyspiesza, punkty rosną, przeszkody lecą szybciej.

## Co jest w grze
- **Tryby:** Droga do Piekła (7 lokacji, 4 bossów), Niekończąca Wigilia, Parada Bossów (po pokonaniu pierwszego bossa). Co-op do 4 graczy.
- **13 rodzajów karpi**, 3 typy pojazdów, **4 bossów po 3 fazy**, 6 broni i bombki.
- **Postęp:** łuski, 4 motocykle, lakiery, 8 ulepszeń, osiągnięcia; w trakcie gry wybór 1 z 3 bonusów po fali.
- **Co-op:** powalonego kolegę podnosisz, stając obok.
- Kilka sekretów. Podpowiedź: dziadek grał na konsoli, babcia robi chrzan, a logo lubi być klikane.

## Rozwój

    npm install
    npm run dev      # serwer + Vite (http://localhost:5173, w SETTINGS wpisz adres serwera localhost:3000)
    npm test         # bot przechodzi kampanię + sprawdzenie typów
    npm run build    # dist/
    node tests/net.mjs                        # test pokoi i rankingu (kilka minut)
    node tests/browser.mjs                    # test w przeglądarce (wymaga Chromium; CHROME=ścieżka)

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
- Brak ponownego łączenia po zerwaniu sieci (można dołączyć jeszcze raz kodem, ale z zerowym wynikiem).
- Postęp liczy gra w przeglądarce, więc ktoś obeznany może dopisać sobie łuski — przy grze ze znajomymi to nie przeszkadza.
- Konta działają na stronie gry, nie w pliku solo.
- Wszystkie modele i dźwięki powstają w kodzie. Biblioteki: three.js, ws i pg (MIT).
