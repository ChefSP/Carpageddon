// Czy boosty się sumują: każde kolejne wzięcie musi dawać więcej niż poprzednie.
import { createWorld, addPlayer, dashCost, perkCount } from '../shared/sim/core';
import { choosePerk } from '../shared/sim/step';
import { damageMult } from '../shared/sim/player';
import { PERKS } from '../shared/data';
const w=createWorld('endless',0,1), p=addPlayer(w,1,{name:'a',bike:0,color:0,upgrades:{},weapons:[0,1]});
const take=(id:string)=>{ p.offer=[id]; choosePerk(w,1,id); };
const check=(ok:boolean,msg:string)=>{ if(!ok) throw new Error(msg); };
const hp=p.maxHp; take('hp'); take('hp'); check(p.maxHp===hp+50,'hp');
const d=[damageMult(p)]; for(let i=0;i<3;i++){ take('dmg'); d.push(damageMult(p)); } check(d.every((x,i)=>!i||x>d[i-1]),'dmg');
take('turbo'); const c1=dashCost(p); take('turbo'); check(dashCost(p)<c1,'turbo');
for(const k of PERKS){ const n=perkCount(p,k.id); take(k.id); take(k.id); check(perkCount(p,k.id)===n+2,k.id); }
console.log('PERKS OK:',PERKS.length,'boostów, wszystkie się sumują');

// Rzadkie boosty
import { offerRares, step, isRareOffer } from '../shared/sim/step';
import { magSize, spawnEnemy } from '../shared/sim/core';
import { RARES, SKIP_SCALES } from '../shared/data';
import { emptyInput } from '../shared/types';
{
  const w=createWorld('endless',0,7), p=addPlayer(w,1,{name:'a',bike:0,color:0,upgrades:{},weapons:[0,1]});
  offerRares(w); check(p.offer.length===3&&p.offer.filter(id=>RARES.find(r=>r.id===id)!.minus).length===1,'2 złote + 1 z minusem');
  const s0=p.scales; choosePerk(w,1,'skip'); check(!p.offer.length&&p.scales===s0+SKIP_SCALES,'pomiń');
  p.offer=['dmg','hp','rate']; choosePerk(w,1,'skip'); check(p.offer.length===3,'zwykłych nie można pominąć');
  const take=(id:string)=>{ p.offer=[id]; choosePerk(w,1,id); };
  const d0=damageMult(p), hp0=p.maxHp, m0=magSize(p,1);
  take('glass'); check(damageMult(p)===d0*2&&p.maxHp===Math.round(hp0/2),'glass');
  take('heavy'); check(damageMult(p)===d0*4&&magSize(p,1)<m0&&p.mag[1]<=magSize(p,1),'heavy');
  for(const id of ['back','trail','pet','wave','wild']) take(id);
  for(let i=0;i<30;i++){ offerRares(w); check(!isRareOffer(p.offer),'posiadane nie wracają'); }
  // wszystkie efekty w ruchu: skok, szarża, strzały, karp obok
  p.god=true; const i=emptyInput(); const seen=new Set<string>();
  for(let t=0;t<600;t++){ if(t%60===0) spawnEnemy(w,'zwykly',p.x+1,1,p.z+2); i.fire=true; i.az=p.z+20; i.jump=t%90===1; i.boost=t%120===5;
    step(w,new Map([[1,i]]),1/60); for(const e of w.events.splice(0)) seen.add(e.k); if(w.s.trails.length) seen.add('lamp'); if(w.s.bullets.some(b=>b.owner===1&&b.vz<0)) seen.add('tyl'); }
  for(const k of ['boom','bite','lamp','tyl']) check(seen.has(k),'efekt '+k);
  // koniec przerwy: rzadkich nie bierzemy za gracza
  p.perks=[]; offerRares(w); w.s.phase='break'; w.s.phaseT=.01; step(w,new Map(),1/60); check(!p.offer.length&&!p.perks.length,'rzadkie przepadają');
  console.log('RARES OK:',RARES.length);
}
