import { ENEMIES, VEHICLES, ROAD_HALF, type EnemyType } from '../data';
import type { Enemy, Player } from '../types';
import { World, clamp, rand, pick, emit, nearestPlayer, spawnEnemy, hurtPlayer, damageEnemy, explode, perkCount, cursed } from './core';

const G=24;
export function spit(w:World,x:number,y:number,z:number,p:{x:number,y:number,z:number},speed:number,dmg:number,kind='spit',spread=0){
  let dx=p.x-x+rand(w,-spread,spread), dy=p.y+1-y, dz=p.z-z+rand(w,-spread,spread); const l=Math.hypot(dx,dy,dz)||1;
  w.s.bullets.push({id:w.nextId++,kind,x,y,z,vx:dx/l*speed,vy:dy/l*speed,vz:dz/l*speed,life:4,owner:-1,dmg,splash:0,pierce:0,hit:[],grav:0,color:0});
}
export function hazard(w:World,kind:'circle'|'ring'|'beam',x:number,z:number,r:number,warn:number,dmg:number,vx=0,dur=.3){
  w.s.hazards.push({id:w.nextId++,kind,x,z,r,t:0,warn,dur,dmg,vx,hitBy:[]});
}

/** Skok balistyczny w stronę punktu w czasie T. */
export function leap(e:{x:number,y:number,z:number,vx:number,vy:number,vz:number},tx:number,tz:number,T:number,g=G){
  e.vx=(tx-e.x)/T; e.vz=(tz-e.z)/T; e.vy=(.9-e.y+.5*g*T*T)/T;
}

function contact(w:World,e:Enemy,p:Player){
  const d=ENEMIES[e.type];
  if((p.x-e.x)**2+(p.z-e.z)**2 < (d.r+.7)**2 && Math.abs(p.y+1-e.y)<d.r+.8){
    if(e.type==='samobojca'){ e.hp=0; emit(w,{k:'boom',x:e.x,y:e.y,z:e.z,a:3}); hurtPlayer(w,p,d.dmg,e); return; }
    if(d.dmg) hurtPlayer(w,p,d.dmg,e);
    if(perkCount(p,'thorns')) damageEnemy(w,e,80*perkCount(p,'thorns'),p.id);
    e.vx=(e.x-p.x)*5+rand(w,-3,3); e.vz=(e.z-p.z)*5; e.vy=9;
  }
}

export function stepEnemies(w:World,dt:number){
  const s=w.s;
  for(const e of s.enemies){
    const d=ENEMIES[e.type];
    e.t+=dt; e.cd-=dt; e.flash=Math.max(0,e.flash-dt);
    const p=nearestPlayer(w,e.x,e.z);
    const ground=d.r*.6;
    const spd=d.speed*Math.min(1.35,1+(s.difficulty-1)*.25)*(cursed(w,'wscieklosc')?1.3:1);
    let gravity=true;
    const toward=(tx:number,tz:number,v:number,k=4)=>{ const dx=tx-e.x,dz=tz-e.z,l=Math.hypot(dx,dz)||1, m=Math.min(v,l*3); const a=1-Math.exp(-dt*k); e.vx+=(dx/l*m-e.vx)*a; e.vz+=(dz/l*m-e.vz)*a; };
    const hover=(h:number)=>{ gravity=false; e.vy+=((h-e.y)*5-e.vy*3)*dt; };
    if(!p){ e.vz-=10*dt; }
    else if(e.t>.55 || e.y<=ground+.05){ // po wyskoku z busa karp przechodzi do swojego zachowania
      switch(e.type){
        case 'zwykly': case 'karpik': case 'pancerny': case 'galareta':
          if(e.y<=ground+.05){ const dx=p.x-e.x,dz=p.z-e.z,l=Math.hypot(dx,dz)||1, T=clamp(l/spd,.35,.75); leap(e,e.x+dx/l*spd*T+p.vx*.2,e.z+dz/l*spd*T+p.vz*.2,T); emit(w,{k:'flop',x:e.x,y:0,z:e.z}); }
          break;
        case 'samobojca': hover(1); toward(p.x+p.vx*.15,p.z,spd,2.2); break;
        case 'ninja':
          hover(1.3+Math.sin(e.t*7)*.5);
          toward(p.x+Math.sin(e.t*3.2+e.id)*6, p.z+Math.cos(e.t*1.7+e.id)*5+2, spd,6);
          if(e.cd<=0){ e.cd=rand(w,1.6,2.6); if(w.rnd()<.5){ spit(w,e.x,e.y,e.z,p,24,9,'luska'); emit(w,{k:'throw',x:e.x,y:e.y,z:e.z}); } else { e.vx=(p.x-e.x)*3; e.vz=(p.z-e.z)*3; } }
          break;
        case 'snajper': case 'mikolaj': {
          if(!e.tx){ e.tx=rand(w,-7.5,7.5)||1; e.tz=rand(w,9,19); }
          hover(2.6+Math.sin(e.t*2)*.3); toward(e.tx,p.z+e.tz,spd,2);
          if(e.type==='snajper'){
            if(e.cd<=0 && e.state===0){ e.state=1; e.cd=1.1; emit(w,{k:'aim',x:e.x,y:e.y,z:e.z}); }
            else if(e.cd<=0){ e.state=0; e.cd=rand(w,2,3.2); spit(w,e.x,e.y,e.z,p,30,d.dmg); emit(w,{k:'spit',x:e.x,y:e.y,z:e.z}); if(w.rnd()<.3) e.tx=rand(w,-7.5,7.5); }
          } else if(e.cd<=0){ e.cd=2.4; hazard(w,'circle',p.x+p.vx*.5,p.z+p.vz*.4,2.6,1.3,d.dmg); emit(w,{k:'throw',x:e.x,y:e.y,z:e.z,s:'prezent'}); }
          break; }
        case 'rozdymka':
          hover(5.5); toward(p.x+Math.sin(e.t)*3,p.z+2,spd,1.5);
          if(e.cd<=0){ e.cd=2.6; hazard(w,'circle',e.x,e.z,2.8,1.1,d.dmg); emit(w,{k:'throw',x:e.x,y:e.y,z:e.z}); }
          break;
        case 'medyk': {
          let v=s.vehicles.find(v=>v.id===e.veh); if(!v){ v=s.vehicles.find(v=>v.hp<v.maxHp); e.veh=v?.id||0; }
          hover(3.8);
          if(v){ toward(v.x+Math.sin(e.t*2)*2,v.z,spd*2,3); if(Math.hypot(v.x-e.x,v.z-e.z)<5){ v.hp=Math.min(v.maxHp,v.hp+28*dt); if(e.cd<=0){ e.cd=.5; emit(w,{k:'heal',x:v.x,y:3,z:v.z}); } } }
          else toward(p.x,p.z,spd);
          break; }
        case 'dzwigar':
          toward(Math.sin(e.t*.6)*5,p.z+14,spd,1.5);
          if(e.cd<=0){
            e.state++; e.cd=2.2;
            if(e.state%2){ hazard(w,'circle',p.x+p.vx*.4,p.z+p.vz*.3,3,1.3,d.dmg); emit(w,{k:'throw',x:e.x,y:e.y+2,z:e.z}); }
            else { s.obstacles.push({id:w.nextId++,kind:'kula',x:clamp(p.x+rand(w,-1,1),-7.5,7.5),z:e.z-3,r:1.1,h:1.5,hp:999,vz:-7,hitBy:[]}); emit(w,{k:'slam',x:e.x,y:0,z:e.z}); }
          }
          break;
        case 'mutant':
          if(e.y<=ground+.05){
            if(e.state===1){ e.state=0; hazard(w,'ring',e.x,e.z,9,0,16,0,.7); emit(w,{k:'slam',x:e.x,y:0,z:e.z}); e.cd=1.2; e.vx=e.vz=0; }
            else if(e.cd<=0){ e.state=1; leap(e,p.x+rand(w,-3,3),p.z+rand(w,1,6),1.1); emit(w,{k:'blub',x:e.x,y:e.y,z:e.z,a:.4}); }
          }
          break;
        case 'zloty':
          hover(2+Math.sin(e.t*3)); toward(Math.sin(e.t*1.3+e.id)*7, p.z+10+Math.sin(e.t*.8)*6, spd,3);
          if(e.t>11){ e.vz+=30*dt; e.z+=20*dt; }
          break;
      }
    }
    if(gravity) e.vy-=G*dt;
    e.x+=e.vx*dt; e.y+=e.vy*dt; e.z+=e.vz*dt;
    if(e.y<ground){ e.y=ground; e.vy=0; e.vx*=.6; e.vz=e.vz*.6-2; }
    if(Math.abs(e.x)>ROAD_HALF+2.5){ e.x=Math.sign(e.x)*(ROAD_HALF+2.5); e.vx*=-.5; }
    for(const q of s.players) if(q.alive && e.hp>0) contact(w,e,q);
  }
  // karpie rozpychają się, żeby nie zlewać się w jedną kulę
  for(let i=0;i<s.enemies.length;i++) for(let j=i+1;j<s.enemies.length;j++){
    const a=s.enemies[i], b=s.enemies[j], min=(ENEMIES[a.type].r+ENEMIES[b.type].r)*.85, dx=b.x-a.x, dz=b.z-a.z, d2=dx*dx+dz*dz;
    if(d2<min*min && Math.abs(a.y-b.y)<min){ const d=Math.sqrt(d2)||.01, push=(min-d)*Math.min(.5,dt*6), nx=d2?dx/d:1, nz=d2?dz/d:0; a.x-=nx*push; a.z-=nz*push; b.x+=nx*push; b.z+=nz*push; }
  }
  s.enemies=s.enemies.filter(e=>e.hp>0&&e.z>-55&&e.z<75);
}

export function stepVehicles(w:World,dt:number){
  const s=w.s;
  for(const v of s.vehicles){
    const d=VEHICLES[v.type]; v.t+=dt; v.flash=Math.max(0,v.flash-dt); v.open=Math.max(0,v.open-dt);
    if(v.leaving){ v.z+=22*dt; }
    else {
      const sway=Math.sin(v.t*.7+v.id)*.6;
      v.z+=clamp((v.tz+Math.sin(v.t*.5+v.id)*3-v.z)*1.2,-14,14)*dt;
      v.x+=clamp((v.tx+sway-v.x)*1.5,-4,4)*dt;
      // dym i zataczanie przy uszkodzeniach
      if(v.hp<v.maxHp*.3) v.x+=Math.sin(v.t*5)*1.5*dt;
      v.cd-=dt;
      const ready=v.z>-22&&v.z<34;
      if(ready && v.cd<=0){
        if(v.cargo>0 && s.enemies.length<34+s.players.length*6){
          const p=nearestPlayer(w,v.x,v.z);
          const n=Math.min(v.cargo, 1+(s.waveNum>4&&w.rnd()<.4?1:0)+(s.players.length>2?1:0));
          for(let i=0;i<n;i++){ const type:EnemyType=pick(w,v.pool); const e=spawnEnemy(w,type,v.x,d.h+.3,v.z-d.l*.25+i,v.id);
            if(p) leap(e,clamp(p.x+rand(w,-4,4),-8,8),p.z+rand(w,2,8),rand(w,.75,1.05)); v.cargo--; }
          v.open=.5; emit(w,{k:'jumpout',x:v.x,y:d.h,z:v.z});
          v.cd=rand(w,1.4,2.8)/Math.min(1.7,1+(s.difficulty-1)*.5);
        } else if(v.cargo<=0){ if(v.cd<=-5) v.leaving=true; }
      }
    }
    // separacja pojazdów
    for(const o of s.vehicles) if(o!==v){ const od=VEHICLES[o.type]; if(Math.abs(o.x-v.x)<(d.w+od.w)/2 && Math.abs(o.z-v.z)<(d.l+od.l)/2+.5){ const push=(v.z>=o.z?1:-1)*6*dt; v.z+=push; o.z-=push; } }
    for(const p of s.players){
      const dx=p.x-v.x, dz=p.z-v.z, hw=d.w/2+.45, hl=d.l/2+.8;
      if(Math.abs(dx)<hw && Math.abs(dz)<hl && p.y<d.h){
        if(hw-Math.abs(dx) < hl-Math.abs(dz)){ p.x=v.x+(dx<0?-hw:hw); p.vx=(dx<0?-7:7); } else { p.z=v.z+(dz<0?-hl:hl); p.vz=(dz<0?-7:7); }
        if(p.inv<=0){ hurtPlayer(w,p,6,v); p.inv=.9; }
      }
    }
  }
  s.vehicles=s.vehicles.filter(v=>v.hp>0&&v.z<72);
}

export function stepThreats(w:World,dt:number){
  const s=w.s;
  for(const b of s.bullets){ if(b.owner>=0) continue;
    if(b.kind==='kapec'){ const p=nearestPlayer(w,b.x,b.z); if(p&&b.life>1.8){ const dx=p.x-b.x,dz=p.z-b.z,l=Math.hypot(dx,dz)||1,a=1-Math.exp(-dt*1.6); b.vx+=(dx/l*15-b.vx)*a; b.vz+=(dz/l*15-b.vz)*a; b.vy+=(1.3-b.y)*4*dt-b.vy*2*dt; } }
    if(b.kind==='korona'){ b.vz+=18*dt; b.x=clamp(b.x,-ROAD_HALF,ROAD_HALF); }
    for(const p of s.players) if(p.alive && (p.x-b.x)**2+(p.z-b.z)**2<.85 && Math.abs(p.y+1-b.y)<1.1){ hurtPlayer(w,p,b.dmg,b); b.life=0; emit(w,{k:'splash',x:b.x,y:b.y,z:b.z}); }
    if(b.y<0) b.life=0;
  }
  for(const h of s.hazards){
    h.t+=dt;
    if(h.kind==='beam') h.x+=h.vx*dt;
    if(h.t<h.warn) continue;
    if(h.t-dt<h.warn){ if(h.kind==='circle') emit(w,{k:'boom',x:h.x,y:.4,z:h.z,a:h.r}); if(h.kind==='beam') emit(w,{k:'laser',x:h.x,y:1,z:h.z}); }
    const k=(h.t-h.warn)/h.dur;
    for(const p of s.players){
      if(!p.alive||h.hitBy.includes(p.id)) continue;
      let hit=false;
      if(h.kind==='circle') hit=k<.5 && Math.hypot(p.x-h.x,p.z-h.z)<h.r+.3;
      else if(h.kind==='beam') hit=Math.abs(p.x-h.x)<h.r && p.y<2.2;
      else { const d=Math.hypot(p.x-h.x,p.z-h.z); hit=Math.abs(d-k*h.r)<.9 && p.y<.7; } // falę uderzeniową można przeskoczyć
      if(hit){ h.hitBy.push(p.id); hurtPlayer(w,p,h.dmg,h); }
    }
  }
  s.hazards=s.hazards.filter(h=>h.t<h.warn+h.dur);
}
export { explode };
