import { GAS, DASH, ENEMIES, BOSSES, VEHICLES, WEAPONS, BIKES, LEVELS, ROAD_HALF, TONES, cleanCurses, type EnemyType, type VehicleType } from '../data';
import type { State, Player, Enemy, Vehicle, Ev, Mode, Loadout } from '../types';

export interface World { s:State; events:Ev[]; nextId:number; queue:{type:VehicleType; pool:EnemyType[]; cargo:number; at:number}[]; loose:{type:EnemyType; at:number}[]; obstacleT:number; wallT:number; strongLevel:number; rnd:()=>number; bossIdx:number; rebirth:number; droute:Record<Route,()=>number>|null; startLevel:number; }
// Wyzwanie dnia: osobny ciąg losowy na fale, przeszkody, szlabany i perki, żeby tempo gry ich nie mieszało.
export type Route='wave'|'obstacle'|'wall'|'perk';

export const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
export const rand=(w:World,a:number,b:number)=>a+w.rnd()*(b-a);
export const pick=<T>(w:World,a:T[])=>a[Math.floor(w.rnd()*a.length)];
export const emit=(w:World,e:Ev)=>{ if(w.events.length<250) w.events.push(e); };
export const alivePlayers=(w:World)=>w.s.players.filter(p=>p.alive);
export function nearestPlayer(w:World,x:number,z:number):Player|undefined{
  let best:Player|undefined, bd=1e9;
  for(const p of w.s.players){ if(!p.alive) continue; const d=(p.x-x)**2+(p.z-z)**2; if(d<bd){bd=d;best=p;} }
  return best;
}

export function createWorld(mode:Mode, level:number, seed=Date.now()):World{
  const make=(n:number)=>{ let a=n>>>0; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; };
  const rnd=make(seed);
  // w wyzwaniu dnia trasa (fale, przeszkody, bonusy) ma osobny generator — walka jej nie przestawia
  return { rnd, droute:mode==='daily'?{wave:make(seed^0x9e3779b9),obstacle:make(seed^0x517cc1b7),wall:make(seed^0x2545f491),perk:make(seed^0x6c8e9cf5)}:null, events:[], nextId:1, queue:[], loose:[], obstacleT:4, wallT:12, strongLevel:-1, startLevel:mode==='daily'?level:0, bossIdx:0, rebirth:0,
    s:{ curses:[], t:0, mode, level, wave:0, waveNum:0, phase:'intro', phaseT:3.5, dist:0, speed:LEVELS[level].speed, gas:0, totalKills:0, difficulty:1, rebirth:0,
      players:[], enemies:[], vehicles:[], boss:null, bullets:[], pickups:[], obstacles:[], hazards:[], trails:[] } };
}

/** Wykonuje fragment „reżyserski” na generatorze trasy. */
export function route<T>(w:World,ch:Route,fn:()=>T):T{ if(!w.droute) return fn(); const r=w.rnd; w.rnd=w.droute[ch]; try{ return fn(); } finally{ w.rnd=r; } }
export const isEndless=(m:Mode)=>m==='endless'||m==='daily';

/** Poziom odrodzenia świata (w co-opie ustala go gospodarz). */
export function setRebirth(w:World,n:number){ w.rebirth=w.s.rebirth=clamp(Math.floor(n)||0,0,10); }

export const cursed=(w:World,id:string)=>w.s.curses.includes(id);
/** Ustawiane przed dodaniem graczy. W wyzwaniu dnia klątw nie ma. */
export function setCurses(w:World,list:unknown){ w.s.curses=w.s.mode==='daily'?[]:cleanCurses(list); }

export function addPlayer(w:World, id:number, l:Loadout):Player{
  const up=l.upgrades||{}; const bike=BIKES[clamp(l.bike|0,0,BIKES.length-1)];
  const lvl=(k:string,max=5)=>clamp((up[k]|0),0,max);
  const maxHp=Math.round(bike.hp*(1+.12*lvl('armor')));
  const weapons=[...new Set([0,1,...(l.weapons||[])])].filter(i=>i>=0&&i<WEAPONS.length).sort((a,b)=>a-b);
  const p:Player={ id, name:(l.name||'Gracz').slice(0,14), bike:BIKES.indexOf(bike), color:l.color, x:(w.s.players.length%2?1:-1)*(1.6+Math.floor(w.s.players.length/2)*2.4)*(w.s.players.length?1:0), y:0, z:0, vx:0, vy:0, vz:0,
    hp:maxHp, maxHp, alive:true, revive:0, downT:0, inv:2, lives:lvl('life',2),
    weapon:0, weapons, mag:WEAPONS.map(d=>Math.round(d.mag*(1+.12*lvl('mag')))), res:WEAPONS.map(d=>d.reserve), reloadT:0, fireT:0, spin:0,
    boost:100*(1+.15*lvl('nitro')), boostMax:100*(1+.15*lvl('nitro')), boosting:false, dashT:0, dashX:0, dashZ:1, dashHeld:false, ram:[], bombs:1+lvl('bombs',3), bombT:0, hornT:0, aimx:0, aimy:1.2, aimz:20, firing:false,
    score:0, kills:0, vkills:0, combo:0, comboT:0, bestCombo:0, scales:0, gold:0, hammer:0, hammerT:0, honks:0, honkT:0, strong:0, hat:l.hat||'auto', suit:l.suit??-1, helm:l.helm??-1, tone:l.tone??TONES[0], champ:!!l.champ, slippy:cursed(w,'slisko'), quad:0, shield:0, frenzy:0, slow:0, perks:[], offer:[], up };
  w.s.players.push(p); return p;
}
/** Koszt szarży po boostach (ten sam na serwerze, w predykcji i na pasku). */
export const dashCost=(p:Player)=>DASH.cost*Math.pow(.85,perkCount(p,'turbo'));
export const perkCount=(p:Player,id:string)=>{ let n=0; for(const x of p.perks) if(x===id) n++; return n; };
export const magSize=(p:Player,i:number)=>Math.max(1,Math.round(WEAPONS[i].mag*(1+.12*(p.up.mag|0))*(p.perks.includes('heavy')?.5:1)));

export function spawnEnemy(w:World, type:EnemyType, x:number,y:number,z:number, veh=0):Enemy{
  const d=ENEMIES[type]; const hp=Math.round(d.hp*w.s.difficulty*(1+.35*w.rebirth));
  const e:Enemy={id:w.nextId++, type, x,y,z, vx:0,vy:0,vz:0, hp, maxHp:hp, t:0, cd:rand(w,1,2.5), state:0, tx:0, tz:0, veh, flash:0};
  w.s.enemies.push(e); return e;
}
export function spawnVehicle(w:World, type:VehicleType, pool:EnemyType[], cargo?:number):Vehicle{
  const d=VEHICLES[type]; const hp=Math.round(d.hp*w.s.difficulty*(1+.35*(w.s.players.length-1))*(1+.35*w.rebirth));
  const lanes=[-6,-2.6,2.6,6].filter(l=>!w.s.vehicles.some(v=>Math.abs(v.tx-l)<2 && !v.leaving));
  const tx=lanes.length?pick(w,lanes):pick(w,[-6,6]);
  const fromBack=w.rnd()<.4;
  const v:Vehicle={id:w.nextId++, type, x:tx, z:fromBack?-70:62, tx, tz:fromBack?rand(w,-4,12):rand(w,9,24), hp, maxHp:hp, t:0, cd:rand(w,1.5,3), cargo:cargo??d.cargo, pool, leaving:false, flash:0, open:0};
  w.s.vehicles.push(v); return v;
}

export function hurtPlayer(w:World,p:Player,dmg:number,src?:{x:number,z:number}){
  if(!p.alive||p.god||p.inv>0||w.s.phase==='over'||w.s.phase==='win') return;
  if(p.shield>0){ emit(w,{k:'shield',x:p.x,y:1,z:p.z}); p.inv=.2; return; }
  dmg=Math.ceil(dmg*(1+.2*w.rebirth));
  if(p.hammer>0) dmg=Math.ceil(dmg/2);
  p.hp-=dmg; p.inv=.35; p.combo=Math.floor(p.combo*.5);
  if(src){ const dx=p.x-src.x; p.vx+=clamp(dx,-1,1)*6; }
  emit(w,{k:'hurt',x:p.x,y:1,z:p.z,a:dmg,p:p.id});
  if(p.hp<=0){
    p.hp=0; p.alive=false; p.downT=0; p.revive=0; p.combo=0; p.firing=false;
    emit(w,{k:'down',x:p.x,y:1,z:p.z,p:p.id,s:p.name});
  }
}

function addScore(p:Player,base:number){
  p.combo++; p.comboT=3.5*(1+.6*perkCount(p,'combo')); p.bestCombo=Math.max(p.bestCombo,p.combo);
  p.score+=Math.round(base*(1+Math.min(p.combo,50)*.08));
}

export function dropPickup(w:World,x:number,z:number,kind?:string){
  if(!kind){ const r=w.rnd(); kind=r<.3?'ammo':r<.52?'hp':r<.64?'nitro':r<.74?'bomb':r<.82?'shield':r<.9?'quad':r<.945?'frenzy':r<.975?'slow':'mlot'; }
  if(kind==='hp'&&cursed(w,'glod')) kind='ammo';
  w.s.pickups.push({id:w.nextId++, kind, x:clamp(x,-ROAD_HALF+.5,ROAD_HALF-.5), z, t:0});
}

export function damageEnemy(w:World,e:Enemy,dmg:number,owner:number,crit=false){
  if(e.hp<=0) return;
  e.hp-=dmg; e.flash=.12;
  emit(w,{k:'hit',x:e.x,y:e.y,z:e.z,a:Math.round(dmg),b:crit?1:0,p:owner});
  if(e.hp>0) return;
  const d=ENEMIES[e.type]; const p=w.s.players.find(q=>q.id===owner);
  emit(w,{k:'die',x:e.x,y:e.y,z:e.z,s:e.type,p:owner});
  w.s.totalKills++;
  if(p){
    p.kills++; addScore(p,d.score*(1+GAS.score*w.s.gas)); p.boost=Math.min(p.boostMax,p.boost+DASH.perKill); { const gain=Math.max(1,Math.round(d.cost))*(1+.25*perkCount(p,'wallet')); p.scales+=Math.floor(gain)+(gain%1&&w.rnd()<gain%1?1:0); }
    if(p.alive&&!cursed(w,'glod')) p.hp=Math.min(p.maxHp,p.hp+1.5*perkCount(p,'vamp'));
    if(e.type==='dzwigar'){ p.strong++; p.scales+=200; dropPickup(w,e.x,e.z,'mlot'); dropPickup(w,e.x+2,e.z,'bomb'); emit(w,{k:'msg',s:'Karp Dźwigar padł! +200 łusek'}); }
    if(e.type==='zloty'){ p.gold++; wish(w,p,e); }
    else if(perkCount(p,'explode') && w.rnd()<.18*perkCount(p,'explode')) explode(w,e.x,e.y,e.z,3.5,70,owner);
  }
  if(e.type==='galareta') for(let i=0;i<4;i++){ const c=spawnEnemy(w,'karpik',e.x,e.y+.5,e.z); c.vx=rand(w,-7,7); c.vy=rand(w,6,11); c.vz=rand(w,-4,6); }
  if(w.rnd()<.055+d.cost*.015) dropPickup(w,e.x,e.z);
}

// Złoty Karp „spełnia życzenie”
function wish(w:World,p:Player,e:Enemy){
  const n=Math.floor(w.rnd()*3);
  if(n===0){ for(const q of w.s.players){ q.alive=true; q.hp=cursed(w,'glod')?Math.max(q.hp,q.maxHp*.5):q.maxHp; } emit(w,{k:'msg',s:'ŻYCZENIE: Zdrowia! Wszyscy w pełni sił.'}); }
  else if(n===1){ for(const q of w.s.players){ q.quad=12; q.frenzy=12; } emit(w,{k:'msg',s:'ŻYCZENIE: Mocy! Poczwórne obrażenia i szał.'}); }
  else { p.scales+=150; for(let i=0;i<5;i++) dropPickup(w,e.x+rand(w,-3,3),e.z+rand(w,-2,4)); emit(w,{k:'msg',s:'ŻYCZENIE: Pieniędzy! +150 łusek.'}); }
}

export function damageVehicle(w:World,v:Vehicle,dmg:number,owner:number){
  if(v.hp<=0) return;
  const p=w.s.players.find(q=>q.id===owner);
  if(p) dmg*=1+.4*perkCount(p,'vhunter');
  v.hp-=dmg; v.flash=.1;
  emit(w,{k:'vhit',x:v.x,y:2,z:v.z,a:Math.round(dmg),p:owner});
  if(v.hp>0) return;
  emit(w,{k:'vexplode',x:v.x,y:1.5,z:v.z,s:v.type,a:v.id});
  if(p){ p.vkills++; addScore(p,VEHICLES[v.type].score*(1+GAS.score*w.s.gas)); p.scales+=12; }
  // ocalali pasażerowie wylatują na wszystkie strony
  for(let i=0;i<Math.min(3,v.cargo);i++){ const e=spawnEnemy(w,pick(w,v.pool),v.x,2.5,v.z); e.vx=rand(w,-8,8); e.vy=rand(w,7,12); e.vz=rand(w,-5,8); e.hp*=.5; }
  dropPickup(w,v.x,v.z); if(v.type==='ciezarowka') dropPickup(w,v.x+1.5,v.z+2);
  explode(w,v.x,1.5,v.z,6,140,owner,v.id);
}

export function damageBoss(w:World,dmg:number,owner:number,crit=false){
  const b=w.s.boss; if(!b||b.hp<=0||b.intro>0) return;
  const p=w.s.players.find(q=>q.id===owner);
  if(p) dmg*=1+.4*perkCount(p,'vhunter');
  const before=b.hp; b.hp=Math.max(0,b.hp-dmg); b.flash=.08;
  emit(w,{k:'hit',x:b.x,y:b.y+2,z:b.z,a:Math.round(dmg),b:crit?1:0,p:owner});
  if(p){ p.score+=Math.round(Math.min(dmg,before)); }
  const ph=b.hp>b.maxHp*.66?0:b.hp>b.maxHp*.33?1:2;
  if(ph>b.phase && b.hp>0){ b.phase=ph; b.step=0; b.cd=1.6; b.act=''; emit(w,{k:'phase',x:b.x,y:b.y,z:b.z,a:ph+1,s:BOSSES[b.type].lines[ph]}); dropPickup(w,rand(w,-5,5),14,'hp'); dropPickup(w,rand(w,-5,5),18,'ammo'); }
  if(b.hp<=0){ b.dying=3; emit(w,{k:'bossdying',x:b.x,y:b.y,z:b.z,s:b.type});
    for(const q of w.s.players){ q.scales+=BOSSES[b.type].reward; q.score+=BOSSES[b.type].reward*20; q.bombs++; } }
}

export function explode(w:World,x:number,y:number,z:number,r:number,dmg:number,owner:number,skipVeh=0){
  emit(w,{k:'boom',x,y,z,a:r});
  for(const e of [...w.s.enemies]){ const d=Math.hypot(e.x-x,e.y-y,e.z-z); if(d<r+ENEMIES[e.type].r){ damageEnemy(w,e,dmg*(1-.4*d/(r+2)),owner); e.vy+=5; e.vx+=(e.x-x)*2; } }
  for(const v of w.s.vehicles) if(v.id!==skipVeh && Math.hypot(v.x-x,v.z-z)<r+2) damageVehicle(w,v,dmg,owner);
  const b=w.s.boss; if(b && Math.hypot(b.x-x,b.z-z)<r+BOSSES[b.type].r) damageBoss(w,dmg,owner);
}
export { WEAPONS };
