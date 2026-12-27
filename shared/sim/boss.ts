import { BOSSES, LEVELS, ROAD_HALF, type BossType, type Attack } from '../data';
import { World, clamp, rand, pick, emit, nearestPlayer, alivePlayers, spawnEnemy, hurtPlayer, dropPickup, isEndless } from './core';
import { spit, hazard, leap } from './enemies';

export function spawnBoss(w:World,type:BossType){
  const d=BOSSES[type]; const hp=Math.round(d.hp*(1+.7*(w.s.players.length-1))*(isEndless(w.s.mode)?1+w.bossIdx*.35:1)*(1+.35*w.rebirth));
  w.s.boss={id:w.nextId++,type,x:0,y:3,z:60,vx:0,vy:0,vz:0,hp,maxHp:hp,phase:0,t:0,cd:2,step:0,act:'',actT:0,intro:4,tx:0,tz:18,flash:0,dying:0};
  emit(w,{k:'bossintro',s:type});
}

export function stepBoss(w:World,dt:number){
  const s=w.s, b=s.boss; if(!b) return;
  const d=BOSSES[b.type]; const ground=d.r*.55;
  b.t+=dt; b.flash=Math.max(0,b.flash-dt);
  if(b.dying>0){
    b.dying-=dt; b.y+=dt*1.5;
    if(Math.floor((b.dying+dt)*6)!==Math.floor(b.dying*6)) emit(w,{k:'boom',x:b.x+rand(w,-3,3),y:b.y+rand(w,-1,3),z:b.z+rand(w,-3,3),a:rand(w,2,4)});
    if(b.dying<=0){ emit(w,{k:'bossdead',x:b.x,y:b.y,z:b.z,s:b.type}); s.boss=null; for(let i=0;i<8;i++) dropPickup(w,rand(w,-7,7),rand(w,2,16)); }
    return;
  }
  if(b.intro>0){ // wjazd w gigantycznym transporterze i efektowne wyjście
    const before=b.intro; b.intro-=dt;
    b.z+=(18-b.z)*(1-Math.exp(-dt*1.4)); b.y=3;
    if(before>1.2&&b.intro<=1.2){ emit(w,{k:'vexplode',x:b.x,y:2,z:b.z,s:'ciezarowka',a:0}); leap(b,0,16,1.1); }
    if(b.intro<=1.2){ b.vy-=24*dt; b.y+=b.vy*dt; b.z+=b.vz*dt; if(b.y<ground){b.y=ground;b.vy=0;b.vz=0;} }
    if(b.intro<=0){ b.intro=0; emit(w,{k:'roar',x:b.x,y:b.y,z:b.z,s:d.lines[0]}); hazard(w,'ring',b.x,b.z,14,.4,12,0,1); }
    return;
  }
  const p=nearestPlayer(w,b.x,b.z); if(!p) return;
  const targets=alivePlayers(w); const tp=targets[b.step%targets.length]||p;
  const rage=(1+b.phase*.25)*d.pace, k=d.dmgK; // każdy kolejny boss: szybciej i mocniej
  b.cd-=dt; b.actT+=dt;
  if(!b.act && b.cd<=0){
    const list:Attack[]=d.phases[b.phase]; b.act=list[b.step%list.length]; b.step++; b.actT=0; b.tx=tp.x; b.tz=tp.z;
    emit(w,{k:'blub',x:b.x,y:b.y,z:b.z,a:.3});
  }
  let done=false, hovering=b.type==='karpator';
  const every=(iv:number)=>Math.floor(b.actT/iv)!==Math.floor((b.actT-dt)/iv);
  const mouth={x:b.x,y:b.y+d.r*.2,z:b.z-d.r*.8};
  switch(b.act as Attack|''){
    case 'spit': if(b.actT>.5 && every(.28/rage)){ for(const q of targets) spit(w,mouth.x,mouth.y,mouth.z,q,19,10*k,'spit',3); emit(w,{k:'spit',...mouth}); } done=b.actT>2.2; break;
    case 'spiral': if(b.actT>.5 && every(.09)){ const a=Math.PI+Math.sin(b.actT*2.6)*1.15; for(const off of b.phase>1?[-.35,.35]:[0]) w.s.bullets.push({id:w.nextId++,kind:'spit',x:mouth.x,y:1.2,z:mouth.z,vx:Math.sin(a+off)*13,vy:0,vz:Math.cos(a+off)*13,life:3.5,owner:-1,dmg:9*k,splash:0,pierce:0,hit:[],grav:0,color:0}); } done=b.actT>3.6; break;
    case 'slippers': if(b.actT>.4 && every(.6/rage)){ spit(w,b.x,b.y+2,b.z-2,pick(w,targets),12,14*k,'kapec',6); emit(w,{k:'throw',x:b.x,y:b.y,z:b.z}); } done=b.actT>2.6; break;
    case 'summon': if(b.actT>.5 && b.actT-dt<=.5){ const pool=LEVELS[s.level].pool; const n=3+b.phase+targets.length; for(let i=0;i<n;i++){ const t=b.type==='krol'?pick(w,[...pool,'karpik' as const]):i%2?'karpik':'zwykly'; const e=spawnEnemy(w,t,b.x,b.y+2,b.z); leap(e,rand(w,-8,8),rand(w,2,14),rand(w,.8,1.3)); } emit(w,{k:'jumpout',x:b.x,y:b.y,z:b.z}); } done=b.actT>1.5; break;
    case 'bombs': if(every(.45/rage)) for(const q of targets) hazard(w,'circle',q.x+rand(w,-1,1),q.z+q.vz*.5,2.6,1.2,18*k); done=b.actT>2.2; break;
    case 'rain': if(every(.16/rage)) hazard(w,'circle',rand(w,-8,8),rand(w,-9,15),rand(w,1.6,2.8),1.4,16*k); done=b.actT>2.8; break;
    case 'barrels': if(every(.55/rage)){ const lane=clamp(pick(w,targets).x+rand(w,-3,3),-7.5,7.5); s.obstacles.push({id:w.nextId++,kind:'beczka',x:lane,z:b.z-3,r:1,h:1.4,hp:40,vz:-6,hitBy:[]}); } done=b.actT>2.4; break;
    case 'laser': if(b.actT<=dt){ const dir=w.rnd()<.5?1:-1; hazard(w,'beam',-dir*ROAD_HALF,0,1,1.3,22*k,dir*(6+b.phase*1.5),2.7/rage+.6); if(b.phase>1) hazard(w,'beam',dir*ROAD_HALF,0,.8,2.2,18*k,-dir*5,3); } done=b.actT>3.6; break;
    case 'tsunami': { // MEGA KARP: ściana wody przez całą drogę — trzeba przeskoczyć
      const waves=1+Math.min(1,b.phase);
      for(let i=0;i<waves;i++){ const at=.5+i*1.1; if(b.actT>=at && b.actT-dt<at){ s.obstacles.push({id:w.nextId++,kind:'fala',x:0,z:b.z-3,r:1,h:1,hp:999,vz:s.speed*.75-13,hitBy:[]}); emit(w,{k:'slam',x:b.x,y:0,z:b.z-3}); if(i===0) emit(w,{k:'msg',s:'TSUNAMI Z WANNY — SKACZ!'}); } }
      done=b.actT>1+waves*1.1; break; }
    case 'grid': // KARPATOR: skan laserowy pasami, na przemian — stań w przerwie, potem ją zmień
      for(const [at,off] of [[0,0],[1,1],...(b.phase>1?[[2,0]]:[])]) if(b.actT>=at && b.actT-dt<at) for(let i=off;i<6;i+=2) hazard(w,'beam',-7+i*2.8,0,1.25,1.15,20*k,0,.3);
      done=b.actT>(b.phase>1?3.6:2.6); break;
    case 'crown': // KRÓL: korony rzucane jak bumerang — lecą i wracają
      if(b.actT>.5 && every(1.1/rage)){ const q=pick(w,targets); for(const off of b.phase>1?[-3.8,0,3.8]:[-1.9,1.9]){ const vz=-Math.sqrt(36*Math.max(4,b.z-q.z+2)), T=-vz/18; w.s.bullets.push({id:w.nextId++,kind:'korona',x:b.x,y:1.2,z:b.z-2,vx:(clamp(q.x+off,-8,8)-b.x)/T,vy:0,vz,life:2*T+.3,owner:-1,dmg:13*k,splash:0,pierce:0,hit:[],grav:0,color:0}); } emit(w,{k:'throw',x:b.x,y:b.y,z:b.z}); }
      done=b.actT>2.8; break;
    case 'slam':
      if(b.actT<=dt){ leap(b,clamp(b.tx,-5,5),clamp(b.tz+7,6,18),1.25/Math.sqrt(rage),24); }
      else if(b.y<=ground+.05 && b.actT>.5){ hazard(w,'ring',b.x,b.z,19,0,20*k,0,1.15/rage+.1); emit(w,{k:'slam',x:b.x,y:0,z:b.z}); done=true; }
      break;
    case 'charge':
      if(b.actT<.9){ if(b.actT<=dt) hazard(w,'beam',b.tx,0,d.r*.75,.9,0,0,.05); b.x+=(b.tx-b.x)*dt*5; }
      else if(b.actT<2.1){ b.z-=34*rage*dt; if(b.z<-9) b.actT=2.1; }
      else { b.z+=(18-b.z)*(1-Math.exp(-dt*2.5)); done=Math.abs(b.z-18)<2; }
      break;
    default: b.x+=(Math.sin(b.t*.8)*5-b.x)*dt; b.z+=(18-b.z)*dt;
  }
  if(done){ b.act=''; b.cd=1.3/rage; }
  // grawitacja i podskakiwanie
  if(hovering && b.act!=='slam'){ b.y+=(3.2+Math.sin(b.t*2)*.6-b.y)*dt*3; b.vy=0; }
  else { b.vy-=24*dt; b.y+=b.vy*dt; if(b.act==='slam'){ b.x+=b.vx*dt; b.z+=b.vz*dt; }
    if(b.y<=ground){ b.y=ground; if(!b.act) { b.vy=7; emit(w,{k:'flop',x:b.x,y:0,z:b.z,a:3}); } else b.vy=0; } }
  b.x=clamp(b.x,-7,7);
  for(const q of s.players) if(q.alive && Math.hypot(q.x-b.x,q.z-b.z)<d.r*.85 && q.y+1>b.y-d.r*.8) hurtPlayer(w,q,(b.act==='charge'?28:14)*k,b);
}
