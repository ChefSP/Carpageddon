// Wyzwanie dnia: ta sama trasa niezależnie od tego, jak kto walczy.
import { createWorld, addPlayer } from '../shared/sim/core';
import { step } from '../shared/sim/step';
import { emptyInput } from '../shared/types';
import { dayKey, dayLevel, daySeed } from '../shared/daily';
const day='2026-12-27';
function run(fire:boolean){
  const w=createWorld('daily',dayLevel(day),daySeed(day)), p=addPlayer(w,1,{name:'a',bike:0,color:0,upgrades:{},weapons:[0,1,2]}); p.god=true;
  const route:string[]=[], seen=new Set<number>(); let wave=0;
  for(let t=0;t<60*200;t++){
    const e=w.s.enemies[0]||w.s.vehicles[0];
    step(w,new Map([[1,{...emptyInput(),fire,weapon:2,sx:Math.sin(t/(fire?40:90)),ax:e?.x??0,ay:1.5,az:e?.z??20}]]),1/60);
    for(const o of w.s.obstacles) if(!seen.has(o.id)){ seen.add(o.id); route.push(o.kind==='mur'?'mur':o.x.toFixed(2)); }
    if(w.s.waveNum!==wave){ wave=w.s.waveNum; route.push('FALA '+w.queue.map(q=>q.type+q.pool.join(',')).join('|')); }
    if(t%(fire?420:660)===419){ w.queue=[]; w.loose=[]; w.s.enemies=[]; w.s.vehicles=[]; w.s.boss=null; }
    w.events.length=0;
  }
  return route;
}
const a=run(true), b=run(false);
const cut=(r:string[])=>r.slice(0,r.findIndex((x,i)=>i>0&&x.startsWith('FALA'))>0?r.findIndex((x,i)=>i>0&&x.startsWith('FALA')):r.length);
const waves=(r:string[])=>r.filter(x=>x.startsWith('FALA'));
const n=Math.min(waves(a).length,waves(b).length);
if(!n||waves(a).slice(0,n).join()!==waves(b).slice(0,n).join()) throw new Error('fale się różnią');
const obs=(r:string[])=>r.filter(x=>!x.startsWith('FALA')&&x!=='mur'), m=Math.min(obs(a).length,obs(b).length,12);
if(!m||obs(a).slice(0,m).join()!==obs(b).slice(0,m).join()) throw new Error('przeszkody się różnią');
console.log('DAILY OK: te same fale',n,'i przeszkody',m,'· dziś',dayKey());
