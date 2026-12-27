# Twoje dźwięki

Wrzuć do TEGO folderu plik o nazwie z tabeli (`.mp3`, `.m4a`, `.wav` albo `.ogg`). Zastąpi dźwięk z gry.
Na GitHubie: wejdź w `client/sounds` → **Add file → Upload files** → **Commit changes**. Render sam przebuduje grę.
Żeby wrócić do starego dźwięku, usuń plik. Nazwy pisz dokładnie tak (małymi literami).

## Finał (Twój głos)
| Plik | Kiedy gra | Napis na ekranie |
|---|---|---|
| `cutscenka-1` | początek | Droga ucichła. Z pobocza zbierają się niedobitki… |
| `cutscenka-2` | karpie skaczą do wanny | …i wracają tam, gdzie ich miejsce: do wanny. |
| `cutscenka-3` | wpada Dźwigar | Nawet Karp Dźwigar. (Pas został przy wannie.) |
| `cutscenka-4` | gwiazdka i pierogi | Pierwsza gwiazdka świeci… WIGILIA URATOWANA! |
| `cutscenka-5` | teaser | C.D.N. Rysiu z Lubasza… |
| `cutscenka-muzyka` | muzyka w tle finału (w pętli) | |

Dłuższe nagranie nie zostanie ucięte: scena poczeka, aż skończysz mówić.
Napisy zmienisz w `client/render/cutscene.ts` (lista `CAPTIONS`).

## Komiks i logo
| Plik | Kiedy gra |
|---|---|
| `komiks-1` … `komiks-5` | lektor do kolejnych kadrów komiksu |
| `logo` | dżingiel przy animacji logo |

## Inne języki
Dubbing wrzuć pod tą samą nazwą do podfolderu `en/`, `de/` albo `uk/`. Gdy pliku brak, gra nagranie polskie.

## Muzyka (w pętli, głośność z suwaka „Muzyka”)
`muzyka-menu` · `muzyka` (jazda) · `muzyka-boss`

## Efekty
| Plik | Dźwięk | Plik | Dźwięk |
|---|---|---|---|
| `shot` | każdy strzał | `shot-0` … `shot-5` | strzał konkretnej broni |
| `hit` | trafienie | `die` | karp pada |
| `blub` | bulgot karpia | `flop` | klapnięcie o drogę |
| `jumpout` | karp wyskakuje z auta | `spit` | plucie |
| `throw` | rzut | `boom` | wybuch |
| `vexplode` | wybuch pojazdu | `crash` | uderzenie w przeszkodę |
| `splash` | chlupnięcie | `hurt` | obrywasz |
| `shield` | tarcza | `down` | motocyklista pada |
| `revive` | wstajesz | `jump` | skok |
| `jumped` | punkty za przeskok | `dash` | szarża |
| `gas` | pełny gaz | `heart` | bicie serca (mało HP) |
| `horn` | klakson | `pickup` | znajdźka |
| `reload` | przeładowanie | `switch` | zmiana broni |
| `wave` | nowa fala | `strong` | wchodzi Dźwigar |
| `bossintro` | wjazd bossa | `roar` | ryk bossa |
| `phase` | nowa faza bossa | `bossdead` | boss pokonany |
| `laser` | laser | `slam` | walnięcie o ziemię |
| `zap` | wyładowanie | `aim` | snajper celuje |
| `ui` | klik w menu | `buy` | zakup |

Krótkie efekty (strzał, trafienie) powinny mieć ułamek sekundy, bo grają bardzo często.
Używaj tylko dźwięków, które sam nagrasz albo masz prawo wykorzystać — strona i repozytorium są publiczne.
