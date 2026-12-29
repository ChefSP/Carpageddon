import { GAS, Z_MAX, LEVELS, PERKS, RARES, SKIP_SCALES, VEHICLES, WEAPONS, ENEMIES, BOSSES, ROAD_HALF, type EnemyType, type BossType } from '../data';
import { emptyInput, type Input, type Player } from '../types';
import { World, rand, pick, emit, alivePlayers, spawnEnemy, spawnVehicle, hurtPlayer, magSize, perkCount, route, isEndless, cursed } from './core';
import { dayLevel } from '../daily';
import { stepPlayer, stepLamps, stepBullets, summonStrong } from './player';
import { stepEnemies, stepVehicles, stepThreats } from './enemies';
import { spawnBoss, stepBoss } from './boss';

export const WAVES_PER_LEVEL=3;
const BOSS_ORDER:BossType[]=['mega','janusz','karpator','krol'];

function startWave(w:World){
  const s=w.s; s.wave++; s.waveNum++; s.phase='wave'; s.phaseT=0;
  if(isEndless(s.mode)) s.level=(w.startLevel+Math.floor((s.waveNum-1)/WAVES_PER_LEVEL))%LEVELS.length;
  const L=LEVELS[s.level];
  s.difficulty=1+(s.waveNum-1)*.065+(isEndless(s.mode)?Math.max(0,s.waveNum-10)*.04:s.level*.04);
  // nowe gatunki pojawiają się stopniowo
  const pool=L.pool.slice(0, Math.max(3, Math.ceil(L.pool.length*(.5+.25*s.wave))));
  const count=Math.min(10, 3+Math.floor(s.waveNum/3)+(s.players.length-1));
  w.queue=[];
  for(let i=0;i<count;i++){
    const type=pick(w,L.vehicles.slice(0, s.waveNum<3?2:L.vehicles.length));
    const cargo=Math.round(VEHICLES[type].cargo*(.65+Math.min(.6,s.waveNum*.04))*(1+.25*(s.players.length-1)));
    const mine=[pick(w,pool),pick(w,pool),pool[0]] as EnemyType[];
    w.queue.push({type,pool:mine,cargo,at:i<2?i*1.5:3+(i-2)*6});
  }
  w.loose=[];
  if(s.waveNum>1) for(let i=0;i<3+s.waveNum;i++){ const t=pick(w,pool); if(ENEMIES[t].cost<=4) w.loose.push({type:t,at:rand(w,6,28)}); }
  if(w.rnd()<.3 || s.waveNum===2) w.loose.push({type:'zloty',at:rand(w,5,18)});
  emit(w,{k:'wave',a:s.waveNum,s:L.name});
  return s.waveNum>=3 && w.rnd()<.1;
}
function nextWave(w:World){ if(route(w,'wave',()=>startWave(w))) summonStrong(w); }

function offerPerks(w:World,rare=false){
  route(w,'perk',()=>{ for(const p of w.s.players){
    if(rare){ // dwie złote i jedna z minusem; losowanie zawsze zużywa tyle samo liczb
      const mix=(list:typeof RARES)=>{ const a=list.map(r=>r.id); for(let i=a.length-1;i>0;i--){ const j=Math.floor(w.rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a.filter(id=>!p.perks.includes(id)); };
      const offer=[...mix(RARES.filter(r=>!r.minus)).slice(0,2),...mix(RARES.filter(r=>r.minus)).slice(0,1)];
      if(offer.length){ p.offer=offer; continue; }
    }
    const bag=[...PERKS]; p.offer=[]; for(let i=0;i<3;i++) p.offer.push(bag.splice(Math.floor(w.rnd()*bag.length),1)[0].id); } });
}
export function choosePerk(w:World,pid:number,id:string){
  const p=w.s.players.find(q=>q.id===pid); if(!p) return;
  if(id==='skip'){ if(!isRareOffer(p.offer)) return; p.offer=[]; p.scales+=SKIP_SCALES; emit(w,{k:'perk',p:pid}); return; }
  if(!p.offer.includes(id)) return;
  p.offer=[]; p.perks.push(id);
  if(id==='glass'){ p.maxHp=Math.round(p.maxHp/2); p.hp=Math.min(p.hp,p.maxHp); }
  if(id==='heavy'){ for(let i=0;i<WEAPONS.length;i++) p.mag[i]=Math.min(p.mag[i],magSize(p,i)); }
  if(id==='hp'){ p.maxHp+=25; if(!cursed(w,'glod')) p.hp=p.maxHp; }
  if(id==='ammo'){ for(let i=0;i<WEAPONS.length;i++){ p.res[i]=WEAPONS[i].reserve; p.mag[i]=magSize(p,i);} p.bombs+=2; }
  emit(w,{k:'perk',p:pid});
}

export const isRareOffer=(offer:string[])=>offer.some(id=>RARES.some(r=>r.id===id));
/** Pokazuje rzadkie karty wszystkim (kody testowe). */
export const offerRares=(w:World)=>offerPerks(w,true);
/** Koniec czasu: zwykłą kartę bierzemy za gracza, rzadka przepada. */
function autoPick(w:World,p:Player){ if(!p.offer.length) return; if(isRareOffer(p.offer)) p.offer=[]; else choosePerk(w,p.id,p.offer[0]); }

function intermission(w:World,rare=false){
  const s=w.s; s.phase='break'; s.phaseT=12; s.bullets=s.bullets.filter(b=>b.owner>=0); s.hazards=[];
  for(const p of s.players){ // odpoczynek: wstają wszyscy, trochę zdrowia i amunicji
    if(!p.alive){ p.alive=true; p.hp=p.maxHp*.5; p.inv=3; emit(w,{k:'revive',x:p.x,y:1,z:p.z,p:p.id}); }
    if(!cursed(w,'glod')) p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.2);
    for(const i of p.weapons) if(isFinite(WEAPONS[i].reserve)) p.res[i]=Math.min(WEAPONS[i].reserve,p.res[i]+Math.ceil(WEAPONS[i].reserve*.3));
    p.bombs=Math.max(p.bombs,Math.min(6,p.bombs+(s.waveNum%2?1:0))); // nie zabiera bombek zebranych ponad 6
  }
  offerPerks(w,rare);
  if(rare) s.phaseT=15;
}

function advance(w:World){
  const s=w.s, L=LEVELS[s.level];
  for(const p of s.players) p.shield=Math.max(p.shield,3*perkCount(p,'lid')); // Pokrywka od Gara
  if(s.mode==='bossrush'){
    if(w.bossIdx>=BOSS_ORDER.length){ s.phase='win'; emit(w,{k:'win'}); return; }
    const t=BOSS_ORDER[w.bossIdx];
    s.level=LEVELS.findIndex(l=>l.boss===t); s.difficulty=1+w.bossIdx*.15; s.waveNum++; s.phase='boss'; spawnBoss(w,t); return;
  }
  if(isEndless(s.mode)){
    if(s.waveNum>0 && s.waveNum%5===0 && w.bossIdx < s.waveNum/5){ s.phase='boss'; spawnBoss(w,BOSS_ORDER[w.bossIdx%4]); return; }
    nextWave(w); return;
  }
  if(s.wave<WAVES_PER_LEVEL){ nextWave(w); return; }
  if(L.boss && w.s.phase!=='clear'){ s.phase='boss'; spawnBoss(w,L.boss); return; }
}

function nextLevel(w:World){
  const s=w.s;
  if(s.level>=LEVELS.length-1){ s.phase='win'; emit(w,{k:'win'}); return; }
  s.level++; s.wave=0; s.phase='intro'; s.phaseT=5; s.enemies=[]; s.vehicles=[]; s.obstacles=[]; s.pickups=[]; s.hazards=[]; s.trails=[];
  emit(w,{k:'level',a:s.level});
}

function director(w:World,dt:number){
  const s=w.s;
  if(s.phase==='intro'){ s.phaseT-=dt; if(s.phaseT<=0) advance(w); return; }
  if(s.phase==='wave'){
    s.phaseT+=dt;
    for(const q of w.queue) if(s.phaseT>=q.at && s.vehicles.length<3+Math.min(2,Math.floor(s.players.length/2))){ spawnVehicle(w,q.type,q.pool,q.cargo); q.at=1e9; }
    w.queue=w.queue.filter(q=>q.at<1e9);
    for(const l of w.loose) if(s.phaseT>=l.at){ l.at=1e9; const side=w.rnd()<.5?-1:1; const e=spawnEnemy(w,l.type,side*11,1,rand(w,0,22)); e.vx=-side*rand(w,6,10); e.vy=rand(w,8,11); if(l.type==='zloty') emit(w,{k:'msg',s:'Złoty Karp! Nie pozwól mu uciec!'}); }
    w.loose=w.loose.filter(l=>l.at<1e9);
    if(!w.queue.length && !w.loose.length && !s.vehicles.length && !s.enemies.length) { emit(w,{k:'cleared',a:s.waveNum}); intermission(w); }
    return;
  }
  if(s.phase==='boss'){
    s.phaseT+=dt;
    if(!s.boss){
      w.bossIdx++; emit(w,{k:'msg',s:'BOSS POKONANY!'});
      s.enemies=[];
      if(s.mode==='campaign'){ s.phase='clear'; s.phaseT=13; offerPerks(w,true); }
      else intermission(w,true);
    }
    return;
  }
  if(s.phase==='break'){
    s.phaseT-=dt;
    if(s.players.every(p=>!p.offer.length)) s.phaseT=Math.min(s.phaseT,2.5);
    if(s.phaseT<=0){
      for(const p of s.players) autoPick(w,p);
      if(s.mode==='campaign' && s.wave>=WAVES_PER_LEVEL && !LEVELS[s.level].boss) nextLevel(w); else advance(w);
    }
    return;
  }
  if(s.phase==='clear'){ s.phaseT-=dt; if(s.players.every(p=>!p.offer.length)) s.phaseT=Math.min(s.phaseT,6); if(s.phaseT<=0){ for(const p of s.players){ autoPick(w,p); p.alive=true; p.hp=p.maxHp; } nextLevel(w); } }
}

function stepWorldObjects(w:World,dt:number){
  const s=w.s, L=LEVELS[s.level];
  if(s.phase==='wave'){
    w.obstacleT-=dt*(1+GAS.speed*s.gas); // szybsza jazda = gęściej na drodze
    if(w.obstacleT<=0) route(w,'obstacle',()=>{ w.obstacleT=rand(w,.6,1.4)/L.obstacleRate*(s.waveNum<3?1.5:1); const kind=pick(w,L.obstacles);
      const r=kind==='klody'||kind==='bariera'?1.7:kind==='auto'||kind==='krowa'?1.4:kind==='pacholek'?.5:1.1;
      s.obstacles.push({id:w.nextId++,kind,x:rand(w,-ROAD_HALF+1,ROAD_HALF-1),z:55,r,h:kind==='krowa'||kind==='auto'?1.6:1,hp:40,vz:0,hitBy:[]}); });
  }
  if(s.phase==='wave'){
    w.wallT-=dt*(1+GAS.speed*s.gas);
    if(w.wallT<=0) route(w,'wall',()=>{ w.wallT=rand(w,14,22); s.obstacles.push({id:w.nextId++,kind:'mur',x:0,z:58,r:1,h:1,hp:999,vz:0,hitBy:[]}); emit(w,{k:'msg',s:'SZLABAN NA CAŁĄ DROGĘ — SKACZ!'}); });
  }
  for(const o of s.obstacles){
    o.z+=(o.vz-s.speed*(o.kind==='beczka'?.45:.75))*dt;
    for(const p of s.players){
      if(!p.alive||p.boosting||o.hitBy.includes(p.id)) continue;
      const wall=o.kind==='mur'||o.kind==='fala', under=wall?Math.abs(p.z-o.z)<.9:Math.hypot(p.x-o.x,p.z-o.z)<o.r+.35;
      if(!under) continue;
      if(p.y>=o.h*.6){ // czysty skok = punkty
        o.hitBy.push(p.id); const pts=Math.round((o.kind==='mur'?400:o.kind==='fala'?250:150)*(1+GAS.score*s.gas)); p.score+=pts; emit(w,{k:'jumped',x:p.x,y:p.y,z:p.z,a:pts,p:p.id});
      } else {
        o.hitBy.push(p.id);
        if(o.kind==='bloto'){ p.vx*=.15; p.slow=1.5; emit(w,{k:'splash',x:p.x,y:.3,z:p.z}); }
        else { hurtPlayer(w,p,o.kind==='pacholek'?4:o.kind==='dziura'?6:o.kind==='fala'?16:11,o); p.vy=o.kind==='dziura'?6:p.vy; emit(w,{k:'crash',x:o.x,y:.6,z:o.z}); if(o.kind==='pacholek'||o.kind==='beczka') o.z=-99; }
      }
    }
  }
  s.obstacles=s.obstacles.filter(o=>o.z>-65);
  for(const u of s.pickups){
    u.t+=dt; u.z-=(u.t>.3?4:0)*dt;
    for(const p of s.players){
      if(!p.alive||u.t<0) continue;
      const d=Math.hypot(p.x-u.x,p.z-u.z), mag=3.2*(1+.25*(p.up.magnet|0))+3*perkCount(p,'magnet');
      if(d<mag){ u.x+=(p.x-u.x)*dt*7; u.z+=(p.z-u.z)*dt*7; }
      if(d<1.3){
        u.t=99;
        if(u.kind==='hp') p.hp=Math.min(p.maxHp,p.hp+35);
        if(u.kind==='ammo') for(const i of p.weapons) if(isFinite(WEAPONS[i].reserve)) p.res[i]=Math.min(WEAPONS[i].reserve,p.res[i]+Math.ceil(WEAPONS[i].reserve*.4));
        if(u.kind==='nitro') p.boost=p.boostMax;
        if(u.kind==='bomb') p.bombs=Math.min(9,p.bombs+1);
        if(u.kind==='shield') p.shield=8;
        if(u.kind==='quad') p.quad=9;
        if(u.kind==='frenzy') p.frenzy=8;
        if(u.kind==='mlot') p.hammer=8;
        if(u.kind==='slow') for(const e of s.enemies) { e.vx*=.1; e.vz*=.1; e.cd+=4; }
        emit(w,{k:'pickup',x:u.x,y:1,z:u.z,p:p.id,s:u.kind});
        break;
      }
    }
  }
  s.pickups=s.pickups.filter(u=>u.t<12&&u.z>-45);
}

function revives(w:World,dt:number){
  const s=w.s, alive=alivePlayers(w);
  for(const p of s.players){
    if(p.alive) continue;
    p.downT+=dt;
    // leżący motocykl wlecze się obok drużyny, żeby dało się go podnieść
    p.z+=(Math.min(p.z,6)-p.z)*dt;
    const helper=alive.find(q=>Math.hypot(q.x-p.x,q.z-p.z)<3.2);
    p.revive=helper?p.revive+dt/2.2:Math.max(0,p.revive-dt*.5);
    if(p.revive>=1 || (p.lives>0 && p.downT>3)){
      if(p.revive<1) p.lives--; else if(helper) helper.score+=500;
      p.alive=true; p.hp=p.maxHp*.5; p.inv=3; p.revive=0; emit(w,{k:'revive',x:p.x,y:1,z:p.z,p:p.id});
    }
  }
  if(s.players.length && !alivePlayers(w).length && s.players.every(p=>p.lives<=0) && s.phase!=='over' && s.phase!=='win'){ s.phase='over'; emit(w,{k:'over'}); }
}

export function step(w:World,inputs:Map<number,Input>,dt:number){
  const s=w.s;
  if(s.phase==='over'||s.phase==='win') return;
  s.t+=dt;
  // PEŁNY GAZ: kto trzyma W przy przednim limicie, ten ciągnie cały świat (w co-opie liczy się średnia drużyny)
  const alive=alivePlayers(w);
  const pushing=alive.filter(p=>(inputs.get(p.id)?.sz??0)>.5 && p.z>=Z_MAX-.4).length;
  s.gas+=((alive.length?pushing/alive.length:0)-s.gas)*Math.min(1,dt*GAS.ramp);
  if(s.gas<.005) s.gas=0;
  s.speed+=(LEVELS[s.level].speed*(1+GAS.speed*s.gas)-s.speed)*Math.min(1,dt*3); s.dist+=s.speed*dt;
  if(s.gas>.5 && (s.phase==='wave'||s.phase==='boss') && Math.floor(s.t*2)!==Math.floor((s.t-dt)*2)) for(const p of alive) p.score+=Math.round(GAS.perSec*s.gas/2);
  for(const p of s.players) stepPlayer(w,p,inputs.get(p.id)||emptyInput(),dt);
  director(w,dt);
  stepVehicles(w,dt);
  stepEnemies(w,dt);
  stepBoss(w,dt);
  stepBullets(w,dt);
  stepLamps(w,dt,s.speed);
  stepThreats(w,dt);
  stepWorldObjects(w,dt);
  revives(w,dt);
}
export { BOSSES, perkCount };
