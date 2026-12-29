// Poradnik w menu. Liczby muszą zgadzać się z shared/sim — przy zmianach zasad popraw też tutaj.
import { BOSSES } from '../../shared/data';
export function guideHtml():string{
  const bosses=Object.values(BOSSES).map(b=>`${b.name}: ${b.reward}`).join(' · ');
  return `
  <h4>Punkty (ranking)</h4><ul class="log">
    <li>Karpie i pojazdy dają punkty. <b>Combo</b>: każdy kolejny szybko po poprzednim jest wart o 8% więcej (do +400% przy ×50). Oberwanie ucina combo o połowę.</li>
    <li>Przeskok przez przeszkodę: 150 · przez tsunami: 250 · przez szlaban: 400.</li>
    <li>Boss: punkt za każdy punkt obrażeń i premia za pokonanie.</li>
    <li><b>Pełny gaz</b> (trzymaj przód przy przednim limicie): do +50% za karpie, pojazdy i przeskoki oraz punkty za samą jazdę.</li>
    <li>Podniesienie kolegi w co-opie: 500.</li></ul>
  <h4>Łuski (pieniądze na zakupy)</h4><ul class="log">
    <li>Karp: od 1 łuski, groźniejszy daje więcej. Pojazd: 12.</li>
    <li>Bossowie — ${bosses}.</li>
    <li>Karp Dźwigar: dodatkowe 200. Złoty Karp spełnia jedno z trzech życzeń, czasem 150 łusek.</li>
    <li>Każde nowe osiągnięcie: 100.</li>
    <li>Poziom odrodzenia dodaje +25% do łusek z gry.</li>
    <li>Łuski trafiają na konto po zakończeniu gry albo po wyjściu przez menu. <b>Zamknięcie karty w trakcie je przepuszcza.</b></li></ul>
  <h4>Znajdźki</h4><ul class="log">
    <li>Pierogi leczą · amunicja · paliwo na szarże · bombka · tarcza z pokrywki</li>
    <li>Poczwórny chrzan (×4 obrażenia) · Szał (bez przeładowań) · Zamrażarka (spowalnia karpie)</li>
    <li>Rzadkość: <b>Ręka jak młot</b> — przez chwilę motocykl sam bije wrogów, a Ty obrywasz o połowę słabiej.</li></ul>
  <h4>Jak przeżyć</h4><ul class="log">
    <li>Fale uderzeniowe, szlaban i tsunami przeskakuj. Lasery i czerwone pola omijaj.</li>
    <li>Szarża chroni przed przeszkodami na drodze i taranuje.</li>
    <li>Gdy padniesz w co-opie, kolega stojący obok Cię podniesie.</li></ul>
  <h4>Rzadkie boosty</h4><p>Po każdym bossie dostajesz dwie złote karty i jedną czerwoną z minusem. Każdą można mieć tylko raz. Możesz je też pominąć i wziąć 150 łusek.</p>
  <h4>Misje dnia</h4><p>Trzy misje na dziś widać w menu głównym. Łuski wpadają od razu po wykonaniu. O północy przychodzą nowe.</p>
  <h4>Czapki i skórki</h4><p>Odblokowują je osiągnięcia i poziomy odrodzenia. Wybierasz je w GARAŻU, niczego nie wzmacniają.</p>
  <h4>Klątwy</h4><p>Dobrowolne utrudnienia przed startem (w co-opie wybiera gospodarz). Każda dodaje procent do łusek z gry. W wyzwaniu dnia ich nie ma.</p>
  <h4>Mistrz dnia</h4><p>Kto wygra wyzwanie dnia, przez następny dzień jeździ z koroną i dostaje 500 łusek.</p>
  <h4>Znajomi i co-op</h4><ul class="log"><li>Znajomych dodajesz po nicku (oboje musicie mieć konto). Widzisz, kto gra, i możesz dołączyć.</li>
    <li>Emotki: klawisze 7, 8, 9, 0 albo przyciski z boku.</li><li>Pokaż cel: klawisz V, środkowy przycisk myszy albo 🎯 na telefonie.</li></ul>
  <h4 id="appinfo">Gra jako aplikacja</h4><ul class="log">
    <li><b>Android (Chrome):</b> menu ⋮ → „Zainstaluj aplikację” albo „Dodaj do ekranu głównego”.</li>
    <li><b>iPhone (Safari):</b> przycisk Udostępnij → „Do ekranu początkowego”.</li>
    <li><b>Komputer (Chrome/Edge):</b> ikonka instalacji po prawej stronie paska adresu.</li></ul>`;
}
