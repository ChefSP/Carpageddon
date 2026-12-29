import { DASH, WEAPONS, BIKES, ENEMIES, BOSSES, VEHICLES, ROAD_HALF, Z_MIN, Z_MAX, DASH_OVER } from '../data';
import type { Input, Player } from '../types';
import { World, clamp, rand, emit, perkCount, dashCost, magSize, damageEnemy, damageVehicle, damageBoss, explode, spawnEnemy } from './core';

/** Fizyka motocykla — wspólna dla serwera i predykcji po stronie klienta. */
export function moveBike(p:Player,i:Input,dt:number){
  const bike=BIKES[p.bike];
  const sp=1+.15*perkCount(p,'speed');
  const maxX=10.5*bike.handling*sp, maxZ=9*bike.accel*sp;
  const sx=p.alive?clamp(i.sx,-1,1):0, sz=p.alive?clamp(i.sz,-1,1):0;
  const grip=p.slippy?.28:1; // klątwa: śliska droga
  const k=1-Math.exp(-dt*9*bike.handling*grip);
  p.vx+=(sx*maxX-p.vx)*k;
  p.vz+=(sz*maxZ-p.vz)*(1-Math.exp(-dt*5*bike.accel*grip));
  p.x+=p.vx*dt; p.z+=p.vz*dt;
  if(Math.abs(p.x)>ROAD_HALF){ p.x=Math.sign(p.x)*ROAD_HALF; p.vx*=-.25; }
  if(p.z<Z_MIN){p.z=Z_MIN;p.vz=0;} // przód: zamiast twardej ściany motocykl po szarży sprężyście wraca na limit
  if(p.z>Z_MAX){ p.vz=Math.min(p.vz,0); if(p.dashT<=0){ p.z=Z_MAX+(p.z-Z_MAX)*Math.exp(-dt*2.2); if(p.z-Z_MAX<.05) p.z=Z_MAX; } }
  // SZARŻA: krótki zryw w kierunku jazdy (bez kierunku — do przodu); odpala się na naciśnięcie, nie na trzymanie
  if(i.boost && !p.dashHeld && p.alive && p.dashT<=0 && p.boost>=dashCost(p)){
    const l=Math.hypot(sx,sz); p.dashX=l?sx/l:0; p.dashZ=l?sz/l:1; p.dashT=DASH.time; p.boost-=dashCost(p);
  }
  p.dashHeld=i.boost;
  p.boost=clamp(p.boost+DASH.regen*dt,0,p.boostMax);
  p.boosting=p.dashT>0 && p.alive;
  if(p.boosting){
    p.dashT-=dt; p.x=clamp(p.x+p.dashX*DASH.speed*dt,-ROAD_HALF,ROAD_HALF); p.z=clamp(p.z+p.dashZ*DASH.speed*dt,Z_MIN,Z_MAX+DASH_OVER);
  } else p.dashT=0;
  if(i.jump && p.alive && p.y<=0){ p.vy=10.5; }
  p.vy-=28*dt; p.y+=p.vy*dt; if(p.y<=0){p.y=0;p.vy=0;}
}

export function stepPlayer(w:World,p:Player,i:Input,dt:number){
  for(const k of ['inv','quad','shield','frenzy','slow','hammer','honkT','hornT','bombT'] as const) p[k]=Math.max(0,p[k]-dt);
  if(p.comboT>0){ p.comboT-=dt; if(p.comboT<=0) p.combo=0; }
  const jumped=i.jump&&p.y<=0&&p.alive;
  const wasDashing=p.dashT>0, wasAir=p.y>0;
  moveBike(p,i,dt);
  // Babciny Wałek: fala uderzeniowa przy lądowaniu
  if(wasAir&&p.y<=0&&p.alive&&p.perks.includes('wave')) explode(w,p.x,.6,p.z,5,150*damageMult(p),p.id);
  if(p.boosting&&p.perks.includes('trail')) dropLamp(w,p);
  if(p.alive&&p.perks.includes('pet')) stepPet(w,p,dt);
  if(!wasDashing && p.boosting){ p.ram=[]; p.inv=Math.max(p.inv,DASH.time+.18); emit(w,{k:'dash',x:p.x,y:.5,z:p.z,p:p.id}); }
  if(p.boosting) ram(w,p);
  // „ręka jak młot”: motocykl sam obija wszystko dookoła, każdy cel co 0,4 s
  if(p.hammer>0){ p.hammerT-=dt; if(p.hammerT<=0){ p.hammerT=.4; p.ram=[]; } ram(w,p,.8); }
  if(jumped) emit(w,{k:'jump',x:p.x,y:0,z:p.z,p:p.id});
  if(!p.alive){ p.firing=false; return; }
  p.aimx=i.ax; p.aimy=i.ay; p.aimz=i.az;
  if(i.horn && p.hornT<=0){ p.hornT=1.2; emit(w,{k:'horn',x:p.x,y:1,z:p.z,p:p.id});
    // sekret: 5 klaksonów pod rząd wywołuje Dźwigara
    p.honks=p.honkT>0?p.honks+1:1; p.honkT=2.5;
    if(p.honks>=5){ p.honks=0; summonStrong(w); } }
  const wi=p.weapons.includes(i.weapon)?i.weapon:p.weapon;
  if(wi!==p.weapon){ p.weapon=wi; p.reloadT=0; p.fireT=Math.max(p.fireT,.2); p.spin=0; emit(w,{k:'switch',p:p.id}); }
  const def=WEAPONS[p.weapon];
  if(p.reloadT>0){
    p.reloadT-=dt;
    if(p.reloadT<=0){ const need=magSize(p,p.weapon)-p.mag[p.weapon]; const take=Math.min(need,p.res[p.weapon]); p.mag[p.weapon]+=take; if(isFinite(p.res[p.weapon])) p.res[p.weapon]-=take; }
  }
  const startReload=()=>{
    if(p.reloadT>0||p.mag[p.weapon]>=magSize(p,p.weapon)) return;
    if(p.res[p.weapon]<=0){ if(p.mag[p.weapon]<=0){ p.weapon=0; emit(w,{k:'msg',s:'Brak amunicji — pistolet!',p:p.id}); } return; }
    p.reloadT=def.reload*(1-.08*(p.up.reload|0))*Math.pow(.85,perkCount(p,'reload'))*(p.perks.includes('wild')?1.6:1); emit(w,{k:'reload',p:p.id});
  };
  if(i.reload) startReload();
  p.fireT-=dt;
  p.firing=i.fire;
  p.spin=def.id==='minigun'&&i.fire?Math.min(1,p.spin+dt*1.8):Math.max(0,p.spin-dt*2);
  if(i.fire && p.fireT<=0 && p.reloadT<=0){
    if(p.mag[p.weapon]<=0 && p.frenzy<=0) startReload();
    else {
      let rate=def.rate*(1+.15*perkCount(p,'rate'))*(p.frenzy>0?1.6:1)*(p.perks.includes('wild')?1.6:1);
      if(def.id==='minigun') rate*=.3+.7*p.spin;
      p.fireT=1/rate;
      if(p.frenzy<=0) p.mag[p.weapon]--;
      fire(w,p);
      if(p.mag[p.weapon]<=0 && p.frenzy<=0) startReload();
    }
  } else if(p.fireT<0) p.fireT=0;
  if(i.bomb && p.bombs>0 && p.bombT<=0){
    p.bombs--; p.bombT=.8;
    const dx=i.ax-p.x, dz=i.az-p.z, d=clamp(Math.hypot(dx,dz),4,26), l=Math.hypot(dx,dz)||1, T=.85, g=22;
    w.s.bullets.push({id:w.nextId++,kind:'bombka',x:p.x,y:1.6,z:p.z,vx:dx/l*d/T,vy:(0.5*g*T*T-1.6)/T,vz:dz/l*d/T,life:2.5,owner:p.id,dmg:260*rareMult(p)*(1+.35*perkCount(p,'bombs'))*(p.hp<p.maxHp*.35?1+.35*perkCount(p,'rage'):1),splash:6.5*(1+.15*perkCount(p,'bombs')),pierce:0,hit:[],grav:g,color:0xff2a55});
    emit(w,{k:'throw',x:p.x,y:1,z:p.z,p:p.id});
  }
}

/** Ogon z Lampek: kolejna lampka co kawałek przejechany w szarży. */
function dropLamp(w:World,p:Player){
  const l=w.s.trails, last=[...l].reverse().find(t=>t.owner===p.id);
  if(last&&Math.hypot(last.x-p.x,last.z-p.z)<1.3) return;
  l.push({id:w.nextId++,x:p.x,z:p.z,t:3,cd:0,owner:p.id}); if(l.length>60) l.shift();
}
export function stepLamps(w:World,dt:number,speed:number){
  const s=w.s;
  for(const t of s.trails){
    t.t-=dt; t.z-=speed*.55*dt; t.cd-=dt;
    if(t.cd>0) continue;
    const p=s.players.find(p=>p.id===t.owner); if(!p) continue;
    const near=s.enemies.filter(e=>e.y<3&&Math.hypot(e.x-t.x,e.z-t.z)<ENEMIES[e.type].r+1);
    const boss=s.boss&&Math.hypot(s.boss.x-t.x,s.boss.z-t.z)<BOSSES[s.boss.type].r+1;
    if(!near.length&&!boss) continue;
    t.cd=.4; const dmg=45*damageMult(p);
    for(const e of near) damageEnemy(w,e,dmg,p.id);
    if(boss) damageBoss(w,dmg,p.id);
    emit(w,{k:'spark',x:t.x,y:.6,z:t.z});
  }
  s.trails=s.trails.filter(t=>t.t>0&&t.z>-30);
}
/** Pomocnik Karpik: co chwilę gryzie najbliższego karpia. */
function stepPet(w:World,p:Player,dt:number){
  p.petT=(p.petT||0)-dt; if(p.petT>0) return;
  let best:{x:number;y:number;z:number}|undefined, bd=10, hit:()=>void=()=>{};
  for(const e of w.s.enemies){ const d=Math.hypot(e.x-p.x,e.z-p.z); if(d<bd){ bd=d; best=e; hit=()=>damageEnemy(w,e,60*damageMult(p),p.id); } }
  const b=w.s.boss; if(!best&&b&&Math.hypot(b.x-p.x,b.z-p.z)<10+BOSSES[b.type].r){ best=b; hit=()=>damageBoss(w,40*damageMult(p),p.id); }
  if(!best) return;
  p.petT=.8; emit(w,{k:'bite',x:best.x,y:best.y+.5,z:best.z,p:p.id}); hit();
}

export function summonStrong(w:World,force=false){
  const s=w.s;
  if(!force && (s.phase!=='wave'||w.strongLevel===s.level)) return false;
  if(s.enemies.some(e=>e.type==='dzwigar')) return false;
  w.strongLevel=s.level; const e=spawnEnemy(w,'dzwigar',0,1.5,45);
  e.hp=e.maxHp=Math.round(e.maxHp*(1+.6*(s.players.length-1)));
  emit(w,{k:'strong'}); return true;
}

/** Taran: każdy cel obrywa tylko raz na szarżę. */
function ram(w:World,p:Player,k=1){
  const m=damageMult(p)*k*(1+.25*perkCount(p,'turbo'));
  for(const e of [...w.s.enemies]) if(!p.ram.includes(e.id) && Math.hypot(e.x-p.x,e.z-p.z)<ENEMIES[e.type].r+1.4 && e.y<p.y+4){ p.ram.push(e.id); e.vx+=(e.x-p.x)*6; e.vy+=8; damageEnemy(w,e,DASH.enemy*m,p.id); }
  for(const v of w.s.vehicles){ const d=VEHICLES[v.type]; if(!p.ram.includes(v.id) && Math.abs(v.x-p.x)<d.w/2+1 && Math.abs(v.z-p.z)<d.l/2+1.2){ p.ram.push(v.id); damageVehicle(w,v,DASH.vehicle*m,p.id); emit(w,{k:'crash',x:p.x,y:1,z:p.z}); } }
  const b=w.s.boss; if(b && !p.ram.includes(b.id) && Math.hypot(b.x-p.x,b.z-p.z)<BOSSES[b.type].r+1.2){ p.ram.push(b.id); damageBoss(w,DASH.boss*m,p.id); }
}

const rareMult=(p:Player)=>(p.perks.includes('glass')?2:1)*(p.perks.includes('heavy')?2:1);
export function damageMult(p:Player){ return rareMult(p)*(1+.08*(p.up.damage|0))*(1+.2*perkCount(p,'dmg'))*(p.quad>0?4:1)*(p.hp<p.maxHp*.35?1+.35*perkCount(p,'rage'):1); }

function fire(w:World,p:Player){
  const d=WEAPONS[p.weapon];
  const ox=p.x, oy=p.y+1.5, oz=p.z;
  let dx=p.aimx-ox, dy=p.aimy-oy, dz=p.aimz-oz; const l=Math.hypot(dx,dy,dz)||1; dx/=l;dy/=l;dz/=l;
  const crit=()=>w.rnd()<.05+.15*perkCount(p,'crit');
  emit(w,{k:'shot',x:ox+dx*1.2,y:oy+dy*1.2,z:oz+dz*1.2,a:p.weapon,p:p.id});
  if(p.perks.includes('back')){ // drugi pocisk w przeciwną stronę, płasko nad drogą
    const h=Math.hypot(dx,dz)||1, bx=-dx/h, bz=-dz/h, speed=d.speed||70;
    w.s.bullets.push({id:w.nextId++,kind:d.id==='rocket'?'rocket':'b',x:ox,y:oy-.3,z:oz,vx:bx*speed,vy:0,vz:bz*speed,life:d.life||.6,owner:p.id,
      dmg:d.dmg*Math.min(d.pellets||1,4)*.5*damageMult(p),splash:d.splash,pierce:perkCount(p,'pierce'),hit:[],grav:0,color:0xffe060});
  }
  if(d.id==='tesla'){ // łańcuch błyskawic
    const targets:{x:number;y:number;z:number;r:number;hit:(m:number)=>void;id:number}[]=[];
    for(const e of w.s.enemies) targets.push({x:e.x,y:e.y,z:e.z,r:ENEMIES[e.type].r,id:e.id,hit:m=>damageEnemy(w,e,m,p.id)});
    for(const v of w.s.vehicles) targets.push({x:v.x,y:1.8,z:v.z,r:2.2,id:v.id,hit:m=>damageVehicle(w,v,m,p.id)});
    const b=w.s.boss; if(b) targets.push({x:b.x,y:b.y+2,z:b.z,r:BOSSES[b.type].r,id:b.id,hit:m=>damageBoss(w,m*1.3,p.id)});
    let fx=ox,fy=oy,fz=oz, dmg=d.dmg*damageMult(p); const used=new Set<number>();
    for(let n=0;n<d.pierce+perkCount(p,'pierce');n++){
      let best:typeof targets[0]|undefined, score=1e9;
      for(const t of targets){ if(used.has(t.id)) continue; const tx=t.x-fx,ty=t.y-fy,tz=t.z-fz, dist=Math.hypot(tx,ty,tz);
        if(n===0){ const along=tx*dx+ty*dy+tz*dz; if(along<0||along>40) continue; const off=Math.hypot(tx-dx*along,ty-dy*along,tz-dz*along)-t.r; if(off>2.5) continue; const sc=along+off*4; if(sc<score){score=sc;best=t;} }
        else if(dist<10+t.r && dist<score){score=dist;best=t;} }
      if(!best) break;
      emit(w,{k:'zap',x:fx,y:fy,z:fz,a:best.x,b:best.y,c:best.z});
      used.add(best.id); fx=best.x;fy=best.y;fz=best.z; best.hit(dmg); dmg*=.8;
    }
    if(!used.size) emit(w,{k:'zap',x:ox,y:oy,z:oz,a:ox+dx*14,b:oy+dy*14,c:oz+dz*14});
    return;
  }
  for(let n=0;n<d.pellets;n++){
    const sx=dx+rand(w,-d.spread,d.spread), sy=dy+rand(w,-d.spread,d.spread)*.4, sz=dz+rand(w,-d.spread,d.spread);
    const c=crit();
    w.s.bullets.push({id:w.nextId++,kind:d.id==='rocket'?'rocket':c?'crit':'b',x:ox,y:oy,z:oz,vx:sx*d.speed,vy:sy*d.speed,vz:sz*d.speed,life:d.life,owner:p.id,
      dmg:d.dmg*damageMult(p)*(c?3:1),splash:d.splash,pierce:d.pierce+perkCount(p,'pierce'),hit:[],grav:0,color:p.quad>0?0xc060ff:d.color});
  }
}

export function stepBullets(w:World,dt:number){
  const s=w.s;
  for(const b of s.bullets){
    b.life-=dt;
    const px=b.x,py=b.y,pz=b.z;
    b.vy-=b.grav*dt; b.x+=b.vx*dt; b.y+=b.vy*dt; b.z+=b.vz*dt;
    if(b.owner<0) continue; // pociski wrogów obsługuje enemies.ts
    const sx=b.x-px,sy=b.y-py,sz=b.z-pz, len2=sx*sx+sy*sy+sz*sz||1;
    const near=(x:number,y:number,z:number,r:number)=>{ const t=clamp(((x-px)*sx+(y-py)*sy+(z-pz)*sz)/len2,0,1); return (px+sx*t-x)**2+(py+sy*t-y)**2+(pz+sz*t-z)**2<r*r; };
    const impact=()=>{ if(b.splash){ explode(w,b.x,b.y,b.z,b.splash,b.dmg,b.owner); b.life=0; return true; } return false; };
    for(const e of s.enemies){
      if(b.life<=0) break;
      if(e.hp<=0||b.hit.includes(e.id)||!near(e.x,e.y,e.z,ENEMIES[e.type].r+.3)) continue;
      if(impact()) break;
      b.hit.push(e.id); damageEnemy(w,e,b.dmg,b.owner,b.kind==='crit');
      if(b.pierce-- <=0) b.life=0;
    }
    const boss=s.boss;
    if(b.life>0&&boss&&boss.intro<=0&&near(boss.x,boss.y+1,boss.z,BOSSES[boss.type].r)){ if(!impact()){ damageBoss(w,b.dmg,b.owner,b.kind==='crit'); b.life=0; } }
    if(b.life>0) for(const v of s.vehicles){
      const d=VEHICLES[v.type];
      let inside=false; for(let n=1;n<=3&&!inside;n++){ const t=n/3, x=px+sx*t,y=py+sy*t,z=pz+sz*t; inside=Math.abs(x-v.x)<d.w/2+.15&&Math.abs(z-v.z)<d.l/2+.15&&y<d.h+.4&&y>0; }
      if(inside){ if(!impact()){ damageVehicle(w,v,b.dmg,b.owner); b.life=0; } break; }
    }
    if(b.life>0) for(const o of s.obstacles){ if(o.kind==='dziura'||o.kind==='bloto'||o.kind==='mur'||o.kind==='fala') continue; if(near(o.x,.7,o.z,o.r)){ if(!impact()){ b.life=0; if(o.kind==='beczka'){ o.hp-=b.dmg; if(o.hp<=0){ o.z=-99; explode(w,o.x,1,o.z===-99?b.z:o.z,5,180,b.owner); } } } break; } }
    if(b.life>0 && b.y<0){ b.y=0; if(!impact()) b.life=0; }
    if(b.kind==='bombka' && b.life<=0 && b.splash && b.y>0) explode(w,b.x,b.y,b.z,b.splash,b.dmg,b.owner);
  }
  s.bullets=s.bullets.filter(b=>b.life>0&&Math.abs(b.z)<80&&Math.abs(b.x)<40);
}
export { magSize };
