// Wszystkie dane gry w jednym miejscu — tu dodaje się nowe bronie, karpie, lokacje i ulepszenia.
export const ROAD_HALF = 8.6;
/** Szarża: koszt paliwa, czas trwania, prędkość, obrażenia taranu. */
export const DASH = { cost:35, time:.22, speed:32, regen:10, perKill:6, enemy:120, vehicle:90, boss:150 };
export const Z_MIN = -12, Z_MAX = 16;
/** Pełny gaz (W przy przednim limicie): o ile rośnie prędkość i punkty, punkty za sekundę, rozpęd. */
export const GAS = { speed:.6, score:.5, perSec:60, ramp:2.5 };
/** O tyle metrów szarża może wyskoczyć przed przedni limit. */
export const DASH_OVER = 9;

export interface WeaponDef { id:string; name:string; desc:string; dmg:number; rate:number; mag:number; reserve:number; reload:number; speed:number; spread:number; pellets:number; splash:number; pierce:number; life:number; color:number; cost:number; }
export const WEAPONS: WeaponDef[] = [
  {id:'pistol', name:'Pistolet Dziadka', desc:'Niezawodny. Nieskończony zapas amunicji.', dmg:24, rate:5, mag:14, reserve:Infinity, reload:1.0, speed:75, spread:.012, pellets:1, splash:0, pierce:0, life:1, color:0xffe08a, cost:0},
  {id:'shotgun', name:'Dubeltówka Sołtysa', desc:'Ściana śrutu. Z bliska zamienia karpia w filety.', dmg:17, rate:1.5, mag:6, reserve:42, reload:1.7, speed:60, spread:.13, pellets:9, splash:0, pierce:0, life:.55, color:0xffb347, cost:0},
  {id:'smg', name:'Terkotka PRL', desc:'Szybkostrzelny pistolet maszynowy z magazynu GS-u.', dmg:14, rate:13, mag:40, reserve:240, reload:1.5, speed:80, spread:.045, pellets:1, splash:0, pierce:0, life:1, color:0xfff2b0, cost:400},
  {id:'rocket', name:'Chrzanowa Wyrzutnia', desc:'Rakiety z ostrym chrzanem. Wybuch obszarowy.', dmg:150, rate:1.1, mag:3, reserve:18, reload:2.2, speed:38, spread:.005, pellets:1, splash:4.5, pierce:0, life:2, color:0xff5a2a, cost:1200},
  {id:'minigun', name:'Młockarnia 3000', desc:'Sześć luf i zero skrupułów. Rozkręca się chwilę.', dmg:16, rate:24, mag:150, reserve:450, reload:3.0, speed:85, spread:.06, pellets:1, splash:0, pierce:0, life:1, color:0xffd060, cost:2500},
  {id:'tesla', name:'Wędka Tesli', desc:'Piorun przeskakuje między rybami. Woda przewodzi.', dmg:55, rate:3.2, mag:20, reserve:100, reload:2.0, speed:0, spread:0, pellets:1, splash:0, pierce:4, life:0, color:0x7fe9ff, cost:4000},
];

export interface EnemyDef { id:string; name:string; hp:number; r:number; speed:number; dmg:number; score:number; scale:number; color:number; belly:number; cost:number; tip:string; }
export const ENEMIES = {
  zwykly:   {id:'zwykly', name:'Zwykły Karp', hp:40, r:.75, speed:7, dmg:8, score:100, scale:1, color:0x8a7a3c, belly:0xe8d48a, cost:1, tip:'Skacze i gryzie.'},
  samobojca:{id:'samobojca', name:'Karp-Samobójca', hp:30, r:.75, speed:13, dmg:24, score:150, scale:.95, color:0xc0392b, belly:0xffb199, cost:2, tip:'Pędzi prosto w ciebie. Zestrzel zanim dotrze.'},
  pancerny: {id:'pancerny', name:'Karp Pancerny', hp:220, r:1.15, speed:4.5, dmg:18, score:350, scale:1.45, color:0x5d6b78, belly:0x9aa7b4, cost:4, tip:'Gruba łuska. Użyj ciężkiej broni.'},
  snajper:  {id:'snajper', name:'Karp Snajper', hp:55, r:.8, speed:5, dmg:14, score:250, scale:1, color:0x3f6b3a, belly:0xc6d99a, cost:3, tip:'Czerwony laser = zaraz plunie.'},
  ninja:    {id:'ninja', name:'Karp Ninja', hp:55, r:.65, speed:14, dmg:12, score:300, scale:.85, color:0x23232e, belly:0x55556a, cost:3, tip:'Zygzakuje i rzuca łuskami.'},
  mutant:   {id:'mutant', name:'Karp Mutant', hp:520, r:1.9, speed:5, dmg:30, score:900, scale:2.4, color:0x6a2f8f, belly:0x9dff5a, cost:9, tip:'Fala uderzeniowa — przeskocz ją!'},
  rozdymka: {id:'rozdymka', name:'Karp Balonowy', hp:80, r:1.1, speed:4, dmg:20, score:300, scale:1.25, color:0xe0862a, belly:0xfff0c0, cost:3, tip:'Unosi się i zrzuca bomby.'},
  galareta: {id:'galareta', name:'Karp w Galarecie', hp:130, r:1.2, speed:5, dmg:14, score:300, scale:1.5, color:0x58c8b0, belly:0xd0fff0, cost:4, tip:'Po śmierci rozpada się na karpiki.'},
  karpik:   {id:'karpik', name:'Karpik', hp:14, r:.45, speed:10, dmg:4, score:40, scale:.5, color:0xd9a520, belly:0xfff1a8, cost:.4, tip:'Mały, ale chodzi stadami.'},
  medyk:    {id:'medyk', name:'Karp Medyk', hp:70, r:.8, speed:6, dmg:6, score:300, scale:1, color:0xe8e8e8, belly:0xff6b6b, cost:3, tip:'Naprawia busy. Zdejmij go najpierw.'},
  mikolaj:  {id:'mikolaj', name:'Karp Mikołaj', hp:160, r:1.1, speed:6, dmg:22, score:600, scale:1.35, color:0xc81e1e, belly:0xffffff, cost:5, tip:'Rozdaje wybuchowe prezenty.'},
  dzwigar:  {id:'dzwigar', name:'Karp Dźwigar', hp:1400, r:2.1, speed:6, dmg:24, score:4000, scale:2.6, color:0xb5653a, belly:0xf2c9a0, cost:0, tip:'Rzadki gość. Ciągnie TIR-a na linie. Kule przeskakuj.'},
  zloty:    {id:'zloty', name:'Złoty Karp', hp:120, r:.8, speed:9, dmg:0, score:1500, scale:1, color:0xffc800, belly:0xfff59a, cost:0, tip:'Spełnia życzenia. Po swojemu: trzeba go zastrzelić.'},
} satisfies Record<string,EnemyDef>;
export type EnemyType = keyof typeof ENEMIES;

export const VEHICLES = {
  furgonetka:{hp:380, w:2.4, l:5, h:2.6, score:600, cargo:6},
  bus:       {hp:620, w:2.7, l:7, h:2.9, score:900, cargo:9},
  ciezarowka:{hp:1100, w:3.0, l:9, h:3.6, score:1600, cargo:14},
};
export type VehicleType = keyof typeof VEHICLES;

export type Attack = 'spit'|'charge'|'slam'|'summon'|'bombs'|'laser'|'slippers'|'barrels'|'rain'|'spiral'|'tsunami'|'grid'|'crown';
export interface BossDef { id:string; name:string; title:string; hp:number; r:number; scale:number; color:number; belly:number; pace:number; dmgK:number; phases:Attack[][]; reward:number; lines:string[]; }
export const BOSSES = {
  mega:   {id:'mega', name:'MEGA KARP', title:'Jeden nie zmieścił się w wannie', hp:3800, r:3.4, scale:4.6, color:0x7a6a2c, belly:0xf0d878, pace:1, dmgK:1, reward:300,
    phases:[['spit','tsunami','slam','summon'],['charge','tsunami','spit','slam','summon'],['charge','tsunami','rain','slam','tsunami','spit']], lines:['BLUP.','BLUUUP!!','*wściekłe mlaskanie*']},
  janusz: {id:'janusz', name:'JANUSZ KARP', title:'Ma wąsy, sandały i pretensje', hp:6500, r:3, scale:3.8, color:0x9a8350, belly:0xf3c9a0, pace:1.1, dmgK:1.15, reward:500,
    phases:[['slippers','barrels','spit'],['slippers','summon','charge','barrels'],['slippers','barrels','slam','spiral','charge']], lines:['Panie, to MÓJ pas!','Za moich czasów karp miał szacunek!','HALINA, PODAJ KAPCIA!']},
  karpator:{id:'karpator', name:'KARPATOR 3000', title:'Hasta la vista, rybobójco', hp:9800, r:3.4, scale:4.2, color:0x6e7f8e, belly:0x3a4450, pace:1.2, dmgK:1.3, reward:800,
    phases:[['grid','laser','spit','bombs'],['grid','spiral','laser','bombs','summon'],['grid','laser','spiral','rain','grid','charge']], lines:['CEL: MOTOCYKLISTA.','TRYB SMAŻENIA: AKTYWNY.','BŁĄD 404: LITOŚĆ NIE ZNALEZIONA.']},
  krol:   {id:'krol', name:'KRÓL KARPI', title:'Władca Wanien, Pan Galarety', hp:16000, r:4, scale:5.6, color:0xa8791c, belly:0xfff0a0, pace:1.3, dmgK:1.5, reward:2000,
    phases:[['crown','summon','slam','rain'],['crown','spiral','laser','charge','summon','bombs'],['crown','tsunami','spiral','slam','grid','charge','crown','barrels']], lines:['KLĘKNIJ PRZED WANNĄ!','TYSIĄC WIGILII! TYSIĄC KRZYWD!','JEŚLI ZGINĘ, ZGINĘ W GALARECIE!']},
} satisfies Record<string,BossDef>;
export type BossType = keyof typeof BOSSES;

export interface LevelDef { id:string; name:string; story:string; sky:number; fog:number; ground:number; road:number; sun:number; sunI:number; amb:number; night:boolean; speed:number; props:string; obstacles:string[]; obstacleRate:number; pool:EnemyType[]; vehicles:VehicleType[]; boss?:BossType; key:number; bpm:number; }
export const LEVELS: LevelDef[] = [
  {id:'wies', name:'Polska Wieś', story:'24 grudnia, 4:00. Ze wszystkich wanien w gminie Wąchock zniknęły karpie. Kurier Zbyszek odpala motor.', sky:0x8fc4e8, fog:0xbcd8ea, ground:0xdfe8ee, road:0x55565c, sun:0xfff0d0, sunI:2.4, amb:.9, night:false, speed:22, props:'village', obstacles:['bela','dziura','krowa'], obstacleRate:.22, pool:['zwykly','zwykly','samobojca','karpik'], vehicles:['furgonetka','furgonetka','bus'], key:45, bpm:128},
  {id:'autostrada', name:'Autostrada A2', story:'Karpiowa Mafia przejęła bramki. Konwój wali na Warszawę.', sky:0xf0b880, fog:0xe8c4a0, ground:0x9aa888, road:0x46474f, sun:0xffb870, sunI:2.6, amb:.8, night:false, speed:30, props:'highway', obstacles:['bariera','pacholek','dziura'], obstacleRate:.3, pool:['zwykly','samobojca','karpik','snajper','pancerny'], vehicles:['furgonetka','bus','ciezarowka'], boss:'mega', key:43, bpm:138},
  {id:'miasto', name:'Miasto Nocą', story:'Neony, śnieg i ryby w tramwajach. Ktoś tu słyszał o „Januszu”.', sky:0x0c1030, fog:0x141a44, ground:0x23263a, road:0x2b2d38, sun:0x8ea0ff, sunI:1.3, amb:.85, night:true, speed:25, props:'city', obstacles:['bariera','pacholek','auto'], obstacleRate:.3, pool:['zwykly','samobojca','snajper','ninja','rozdymka','medyk'], vehicles:['furgonetka','bus','bus'], key:41, bpm:132},
  {id:'las', name:'Droga przez Las', story:'Choinki stoją gęsto. Za gęsto. Coś chlupocze w rowie.', sky:0x6e8a9a, fog:0x7e98a0, ground:0xc4d2d4, road:0x45464a, sun:0xd8e8ff, sunI:1.8, amb:.8, night:false, speed:23, props:'forest', obstacles:['klody','dziura','klody'], obstacleRate:.36, pool:['zwykly','ninja','samobojca','galareta','snajper','mikolaj'], vehicles:['furgonetka','ciezarowka'], boss:'janusz', key:38, bpm:134},
  {id:'bagna', name:'Bagna Karpiowe', story:'Tu się urodziły. Tu się uczyły nienawidzić chrzanu.', sky:0x32483a, fog:0x415c48, ground:0x2f4a38, road:0x48443a, sun:0xc0ffb0, sunI:1.6, amb:.95, night:true, speed:20, props:'swamp', obstacles:['bloto','klody','dziura'], obstacleRate:.34, pool:['galareta','zwykly','karpik','mutant','rozdymka','medyk'], vehicles:['bus','ciezarowka'], key:36, bpm:122},
  {id:'fabryka', name:'Fabryka Nielegalnej Hodowli', story:'Tysiące akwariów. Taśmy produkcyjne. I coś bardzo metalowego.', sky:0x2a1c18, fog:0x47302a, ground:0x39332f, road:0x3c3c42, sun:0xff9a50, sunI:1.9, amb:.8, night:true, speed:26, props:'factory', obstacles:['beczka','bariera','dziura'], obstacleRate:.38, pool:['pancerny','samobojca','ninja','snajper','medyk','mutant','mikolaj'], vehicles:['furgonetka','bus','ciezarowka'], boss:'karpator', key:40, bpm:144},
  {id:'baza', name:'Tajna Baza Karpiowej Mafii', story:'Za tymi drzwiami siedzi On. Jeśli nie wrócisz przed pierwszą gwiazdką, Święta przepadną.', sky:0x1a0a22, fog:0x2e1238, ground:0x221a2c, road:0x342a3c, sun:0xff70c0, sunI:1.8, amb:.95, night:true, speed:28, props:'base', obstacles:['beczka','bariera','klody'], obstacleRate:.4, pool:['zwykly','samobojca','pancerny','snajper','ninja','mutant','rozdymka','galareta','medyk','mikolaj'], vehicles:['bus','ciezarowka','ciezarowka'], boss:'krol', key:35, bpm:150},
];

export const BIKES = [
  {id:'komar', name:'Romet Komar', desc:'Legenda. Pierdzi, ale jedzie.', hp:100, handling:1, accel:1, cost:0},
  {id:'wsk', name:'WSK 175', desc:'Duma Świdnika. Zwinna.', hp:100, handling:1.22, accel:1.2, cost:700},
  {id:'chopper', name:'Chopper „Sum”', desc:'Ciężki i pancerny. Łuska na baku.', hp:165, handling:.85, accel:.9, cost:1800},
  {id:'sandacz', name:'Ścigacz „Sandacz”', desc:'Drapieżnik. Karpie się go boją.', hp:125, handling:1.4, accel:1.45, cost:4200},
];
export const PAINTS = [0xd83a2e, 0x2e7bd8, 0x2fae5a, 0xf2b01e, 0x8e44ad, 0x1d1d22, 0xf4f4f4, 0xff6fb5];

export const UPGRADES = [
  {id:'armor', name:'Pancerz', desc:'+12% zdrowia motocykla', max:5, cost:150},
  {id:'damage', name:'Kaliber', desc:'+8% obrażeń', max:5, cost:200},
  {id:'reload', name:'Zręczne Łapy', desc:'-8% czasu przeładowania', max:5, cost:120},
  {id:'mag', name:'Większe Magazynki', desc:'+12% pojemności', max:5, cost:140},
  {id:'nitro', name:'Bimber do Baku', desc:'+15% paliwa na szarże', max:5, cost:100},
  {id:'magnet', name:'Magnes na Znajdźki', desc:'+25% zasięgu zbierania', max:4, cost:90},
  {id:'bombs', name:'Torba na Bombki', desc:'+1 bombka na start', max:3, cost:350},
  {id:'life', name:'Sianko pod Obrusem', desc:'+1 samodzielne wstanie po upadku', max:2, cost:900},
];
export type Upgrades = Record<string,number>;
export const upgradeCost = (id:string, lvl:number) => UPGRADES.find(u=>u.id===id)!.cost * (lvl+1);

// Rzadkie boosty: po bossie, każdy tylko raz. „minus” = czerwona karta z haczykiem.
export const RARES:{id:string;name:string;desc:string;minus?:string}[] = [
  {id:'back', name:'Strzały do Tyłu', desc:'Każdy strzał wypuszcza też pocisk do tyłu (połowa obrażeń)'},
  {id:'trail', name:'Ogon z Lampek', desc:'Szarża zostawia na drodze lampki, które rażą karpie'},
  {id:'pet', name:'Pomocnik Karpik', desc:'Oswojony karp jedzie obok i gryzie innych'},
  {id:'wave', name:'Babciny Wałek', desc:'Lądowanie po skoku robi falę uderzeniową'},
  {id:'glass', name:'Szklany Zbyszek', desc:'Obrażenia ×2', minus:'Maksymalne zdrowie o połowę mniejsze'},
  {id:'heavy', name:'Ciężka Lufa', desc:'Obrażenia ×2', minus:'Magazynki o połowę mniejsze'},
  {id:'wild', name:'Wściekły Spust', desc:'+60% szybkostrzelności', minus:'Przeładowanie trwa o 60% dłużej'},
];
export const SKIP_SCALES = 150;

export const PERKS = [
  {id:'dmg', name:'Ostry Chrzan', desc:'+20% obrażeń'},
  {id:'rate', name:'Kawa Zbożowa', desc:'+15% szybkostrzelności'},
  {id:'vamp', name:'Smak Zwycięstwa', desc:'Każde zabicie leczy 1,5 HP'},
  {id:'hp', name:'Pierogi Babci', desc:'+25 maks. HP i pełne leczenie'},
  {id:'explode', name:'Wybuchowa Galareta', desc:'18% szans, że karp wybuchnie przy śmierci'},
  {id:'pierce', name:'Ości w Lufie', desc:'Pociski przebijają +1 cel'},
  {id:'crit', name:'Szczęśliwa Łuska', desc:'+15% szans na trafienie krytyczne ×3'},
  {id:'ammo', name:'Skrytka Wujka', desc:'Pełna amunicja i +2 bombki'},
  {id:'speed', name:'Smar ze Śledzia', desc:'+15% zwrotności i przyspieszenia'},
  {id:'thorns', name:'Kolczasta Rama', desc:'Karpie, które cię dotkną, obrywają 80 obrażeń'},
  {id:'combo', name:'Kolędnik', desc:'Combo trwa o 60% dłużej'},
  {id:'vhunter', name:'Łowca Busów', desc:'+40% obrażeń w pojazdy i bossów'},
  {id:'lid', name:'Pokrywka od Gara', desc:'Każda nowa fala zaczyna się od 3 s tarczy'},
  {id:'bombs', name:'Bombka Babci', desc:'+35% obrażeń bombek i większy wybuch'},
  {id:'wallet', name:'Karpiowy Portfel', desc:'+25% łusek za karpie'},
  {id:'turbo', name:'Kompot z Suszu', desc:'Szarża kosztuje 15% mniej i taranuje mocniej'},
  {id:'magnet', name:'Magnes z Lodówki', desc:'Znajdźki same lecą do ciebie z daleka'},
  {id:'reload', name:'Zwinne Łapki', desc:'15% szybsze przeładowanie'},
  {id:'rage', name:'Złość Zbyszka', desc:'+35% obrażeń, gdy masz mało zdrowia'},
];

export const ACHIEVEMENTS = [
  {id:'first', name:'Pierwsza Krew (Rybia)', desc:'Zabij karpia', check:(s:Stats)=>s.kills>=1},
  {id:'k500', name:'Filecik', desc:'500 karpi łącznie', check:(s:Stats)=>s.kills>=500},
  {id:'k5000', name:'Przemysł Rybny', desc:'5000 karpi łącznie', check:(s:Stats)=>s.kills>=5000},
  {id:'bus', name:'Kontrola Drogowa', desc:'Zniszcz 25 pojazdów', check:(s:Stats)=>s.vehicles>=25},
  {id:'boss', name:'Wielka Ryba', desc:'Pokonaj bossa', check:(s:Stats)=>s.bosses>=1},
  {id:'combo', name:'Rozkręcony', desc:'Combo ×30', check:(s:Stats)=>s.bestCombo>=30},
  {id:'gold', name:'Trzy Życzenia', desc:'Upoluj Złotego Karpia', check:(s:Stats)=>s.gold>=1},
  {id:'strong', name:'Zawody Siłaczy', desc:'Pokonaj Karpia Dźwigara', check:(s:Stats)=>(s.strong||0)>=1},
  {id:'king', name:'Uratowane Święta', desc:'Pokonaj Króla Karpi', check:(s:Stats)=>s.king>=1},
];
export interface Stats { kills:number; vehicles:number; bosses:number; bestCombo:number; gold:number; king:number; games:number; strong?:number; }

/* ---------- kosmetyka: czapki i skórki za osiągnięcia i odrodzenia ---------- */
export interface Cosmetic { id:string; name:string; ach?:string; rebirth?:number; }
export const HATS:Cosmetic[]=[
  {id:'auto',name:'Świąteczna (domyślna)'},
  {id:'brak',name:'Sam kask'},
  {id:'kask',name:'Kask Dziadka',ach:'k500'},
  {id:'wedkarz',name:'Kapelusz Wędkarza',ach:'bus'},
  {id:'kucharz',name:'Czapka Kucharza',ach:'gold'},
  {id:'silacz',name:'Opaska Siłacza',ach:'strong'},
  {id:'korona',name:'Korona Króla Karpi',ach:'king'},
  {id:'rogi',name:'Rogi Odrodzonego',rebirth:1},
  {id:'aureola',name:'Aureola Legendy',rebirth:3},
];
export interface Skin extends Cosmetic { color:number; metal?:boolean; glow?:number; }
export const SKINS:Skin[]=[
  {id:'ogien',name:'Ognista',color:0xff4a00,glow:0xffd030,ach:'combo'},
  {id:'zloto',name:'Złoty Karp',color:0xffc61b,metal:true,ach:'king'},
  {id:'neon',name:'Neon',color:0x16161f,glow:0x30ffe0,rebirth:1},
  {id:'chrom',name:'Chrom',color:0xdfe6f0,metal:true,rebirth:2},
];

export const TONES=[0xe8b894,0xf6d3b8,0xc98f66,0x9a6540,0x5e3b26];
/** Klątwy: dobrowolne utrudnienia za więcej łusek. */
export const CURSES=[
  {id:'mgla',name:'Mgła',desc:'Widać tylko kawałek drogi.',bonus:.25},
  {id:'glod',name:'Bez pierogów',desc:'Pierogi nie wypadają, w przerwach nie odzyskujesz zdrowia.',bonus:.4},
  {id:'slisko',name:'Śliska droga',desc:'Motocykl reaguje z opóźnieniem.',bonus:.2},
  {id:'wscieklosc',name:'Wściekłe karpie',desc:'Karpie są o 30% szybsze.',bonus:.3},
];
export const curseBonus=(ids:string[])=>CURSES.reduce((n,c)=>n+(ids.includes(c.id)?c.bonus:0),0);
export const cleanCurses=(x:unknown)=>CURSES.filter(c=>Array.isArray(x)&&x.includes(c.id)).map(c=>c.id);
export const EMOTES=['👍','😂','🆘','🙏','🎉','🐟'];
