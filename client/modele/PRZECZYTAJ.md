# Twoje modele 3D

Wrzuć tu plik `.glb` o nazwie z listy — zastąpi model w grze. Usuniesz plik, wraca stary.
Na GitHubie: `client/modele` → **Add file → Upload files** → **Commit changes**.

## Nazwy
**Karpie:** `karp-zwykly` `karp-samobojca` `karp-pancerny` `karp-snajper` `karp-ninja` `karp-mutant` `karp-rozdymka` `karp-galareta` `karp-karpik` `karp-medyk` `karp-mikolaj` `karp-dzwigar` `karp-zloty`

**Bossowie:** `boss-mega` `boss-janusz` `boss-karpator` `boss-krol`

**Pojazdy:** `pojazd-furgonetka` `pojazd-bus` `pojazd-ciezarowka`

**Przeszkody:** `przeszkoda-bela` `przeszkoda-dziura` `przeszkoda-krowa` `przeszkoda-bariera` `przeszkoda-pacholek` `przeszkoda-klody` `przeszkoda-auto` `przeszkoda-beczka` `przeszkoda-kula` `przeszkoda-bloto` `przeszkoda-mur` `przeszkoda-fala`

Motocykla z kierowcą tak się nie podmienia (ma swoje kolory i czapki).

## Gdy model stoi źle
W `ustawienia.json` dopisz wpis z nazwą modelu: `obrot` w stopniach (np. 180, gdy jedzie tyłem),
`skala` (1.3 = o 30% większy), `wyzej` (przesunięcie w górę; ujemne w dół). Wielkość gra dopasowuje sama.

## Zasady
- Plik `.glb` bez kompresji Draco, najlepiej poniżej 1 MB i kilku tysięcy trójkątów (karpi bywa dużo naraz).
- Animacje z pliku nie są odtwarzane.
- Bierz modele CC0 (nie trzeba podpisywać) albo CC-BY — wtedy dopisz autora w `shared/credits.ts`.
