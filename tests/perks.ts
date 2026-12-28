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
