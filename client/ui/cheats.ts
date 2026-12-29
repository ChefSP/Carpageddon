import { offerRares } from '../../shared/sim/step';
// Kody do testowania — tylko w grze solo. Konsola otwiera się klawiszem ` (pod Esc).
import { LEVELS, WEAPONS, BIKES } from '../../shared/data';
import type { BossType } from '../../shared/data';
import { magSize, spawnEnemy, type World } from '../../shared/sim/core';
import { summonStrong } from '../../shared/sim/player';
import { spawnBoss } from '../../shared/sim/boss';
import type { Save } from './save';

export const CHEAT_HELP:[string,string][]=[
  ['BOG','nieśmiertelność (włącz/wyłącz)'],['AMMO','wszystkie bronie, pełna amunicja, 9 bombek'],
  ['FALA','kasuje obecną falę'],['BOSS1 … BOSS4','Mega, Janusz, Karpator, Król'],
  ['LVL1 … LVL7','skok do lokacji'],['ZLOTY','przywołuje Złotego Karpia'],['ZLOTE','rozdaje rzadkie boosty'],
  ['HP10','zostawia 10 HP (test czerwonego ekranu)'],  ['MLOT','ręka jak młot'],['SILACZ','Karp Dźwigar'],['FINAL','scena zwycięstwa'],['KASA','+5000 łusek (zostaje na stałe)'],
  ['ODBLOKUJ','wszystkie lokacje, motocykle i bronie (na stałe)'],
];

function clear(w:World){ const s=w.s; s.enemies=[]; s.vehicles=[]; s.obstacles=[]; s.bullets=[]; s.hazards=[]; s.boss=null; w.queue=[]; w.loose=[]; }

/** Zwraca komunikat dla gracza. */
export function runCheat(raw:string,w:World,save:Save):string{
  const code=raw.trim().toUpperCase().replace(/[\sŁ]/g,c=>c==='Ł'?'L':''), s=w.s, p=s.players[0];
  if(code==='KASA'){ save.scales+=5000; return '+5000 łusek'; }
  if(code==='ODBLOKUJ'){ save.level=LEVELS.length-1; save.bikes=BIKES.map((_,i)=>i); save.weapons=WEAPONS.map((_,i)=>i); save.stats.bosses=Math.max(1,save.stats.bosses); return 'Wszystko odblokowane (motocykl zmienisz od następnej gry)'; }
  if(s.phase==='over'||s.phase==='win') return 'Gra już się skończyła';
  if(code==='BOG'){ p.god=!p.god; if(p.god){ p.hp=p.maxHp; p.alive=true; } return p.god?'Nieśmiertelność WŁĄCZONA':'Nieśmiertelność wyłączona'; }
  if(code==='AMMO'){ p.weapons=WEAPONS.map((_,i)=>i); for(const i of p.weapons){ p.res[i]=WEAPONS[i].reserve; p.mag[i]=magSize(p,i); } p.bombs=9; return 'Pełny arsenał (bronie 1–6)'; }
  if(code==='HP10'){ p.god=false; p.hp=10; return 'Zostało 10 HP'; }
  if(code==='MLOT'){ p.hammer=20; return 'Ręka jak młot!'; }
  if(code==='SILACZ') return summonStrong(w,true)?'Nadchodzi Dźwigar':'Dźwigar już tu jest';
  if(code==='FINAL'){ clear(w); s.phase='win'; return 'Wigilia uratowana'; }
  if(code==='ZLOTE'){ offerRares(w); return 'Rzadkie karty na stole'; }
  if(code==='ZLOTY'){ const e=spawnEnemy(w,'zloty',0,2,p.z+10); e.vy=8; return 'Złoty Karp!'; }
  if(code==='FALA'){ if(s.phase!=='wave') return 'Teraz nie trwa fala'; clear(w); return 'Fala skasowana'; }
  const lvl=/^LVL([1-7])$/.exec(code);
  if(lvl){ clear(w); Object.assign(s,{level:+lvl[1]-1,wave:0,phase:'intro',phaseT:2}); return 'Lokacja: '+LEVELS[s.level].name; }
  const boss=/^BOSS([1-4])$/.exec(code);
  if(boss){ const t=(['mega','janusz','karpator','krol'] as BossType[])[+boss[1]-1]; clear(w); Object.assign(s,{level:LEVELS.findIndex(l=>l.boss===t),wave:3,phase:'boss',phaseT:0}); spawnBoss(w,t); return 'Boss nadjeżdża'; }
  return 'Nieznany kod';
}
