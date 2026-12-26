import assert from 'node:assert';
import { createWorld, addPlayer, spawnEnemy } from '../shared/sim/core';
import { step } from '../shared/sim/step';
import { emptyInput } from '../shared/types';
const w=createWorld('campaign',0,1), p=addPlayer(w,1,{name:'a',bike:0,color:0,upgrades:{},weapons:[0,1]}); w.rnd=()=>.99; // bez losowych znajdziek
const go=(boost:boolean,n:number,sx=0)=>{ for(let k=0;k<n;k++) step(w,new Map([[1,{...emptyInput(),boost,sx}]]),1/60); };
const e=spawnEnemy(w,'zwykly',0,1,4); p.inv=0;
go(true,60);
assert.ok(p.z>5&&p.z<9,'jedna szarża do przodu mimo trzymania: z='+p.z);
assert.ok(e.hp<=0,'taran zabija zwykłego karpia');
assert.ok(p.boost<100&&p.boost>60,'paliwo zużyte i odnawia się: '+p.boost);
go(false,1); const x=p.x; go(true,14,1); assert.ok(p.x-x>5,'unik w bok');
p.boost=10; go(false,1); const z=p.z; go(true,10); assert.ok(Math.abs(p.z-z)<.5,'bez paliwa nie ma szarży');
console.log('DASH OK');
// szarża przebija przedni limit, a potem motocykl wraca
p.z=16; p.boost=100; go(false,1); go(true,14); assert.ok(p.z>21,'przebicie limitu: '+p.z); go(false,180); assert.ok(Math.abs(p.z-16)<.1,'powrót: '+p.z);
console.log('SCIANA OK');
// pełny gaz: świat przyspiesza tylko przy trzymanym W na limicie
w.rnd=()=>.99; const gas=(sz:number,n:number)=>{ for(let k=0;k<n;k++) step(w,new Map([[1,{...emptyInput(),sz}]]),1/60); };
p.hp=p.maxHp; p.inv=999; w.s.enemies=[]; w.s.vehicles=[]; w.s.phase='intro'; w.s.phaseT=999;
gas(0,200); const v0=w.s.speed; p.z=16; gas(1,200); assert.ok(w.s.gas>.95&&w.s.speed>v0*1.5,'gaz: '+w.s.gas+' '+w.s.speed);
gas(0,200); assert.ok(w.s.gas===0&&Math.abs(w.s.speed-v0)<.5,'powrót prędkości: '+w.s.speed);
console.log('GAZ OK');
// skok przez szlaban = punkty, bez skoku = obrażenia; młot; dźwigar
{ const w=createWorld('campaign',0,5), p=addPlayer(w,1,{name:'a',bike:0,color:0,upgrades:{},weapons:[0,1]}); w.rnd=()=>.99; w.s.phase='wave'; w.queue=[{type:'bus',pool:['zwykly'],cargo:1,at:1e8}]; w.obstacleT=w.wallT=999;
  const run=(n:number,extra={})=>{ for(let k=0;k<n;k++) step(w,new Map([[1,{...emptyInput(),...extra}]]),1/60); };
  const wall=(z:number)=>w.s.obstacles.push({id:w.nextId++,kind:'mur',x:0,z,r:1,h:1,hp:999,vz:0,hitBy:[]});
  p.inv=0; wall(3); run(30); assert.ok(p.hp<p.maxHp,'szlaban boli'); 
  p.inv=0; const hp=p.hp, sc=p.score; wall(4); run(1,{jump:true}); run(40); assert.ok(p.hp===hp&&p.score>=sc+400,'skok: '+(p.score-sc));
  p.hammer=5; const e=spawnEnemy(w,'pancerny',1.5,1,0); run(90); assert.ok(e.hp<e.maxHp,'młot bije');
  for(let i=0;i<5;i++){ run(1,{horn:true}); run(80); } assert.ok(w.s.enemies.some(x=>x.type==='dzwigar'),'5 klaksonów wywołuje dźwigara');
  console.log('SKOK/MLOT/DZWIGAR OK'); }
