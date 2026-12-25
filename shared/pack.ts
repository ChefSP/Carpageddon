// Odchudzanie snapshotów: zaokrąglamy liczby i pomijamy pola istotne tylko dla serwera.
import type { State } from './types';
const SKIP=new Set(['ram','hit','hitBy','pool','up','grav','splash','pierce','dmg']);
export function packState(s:State):State{
  return JSON.parse(JSON.stringify(s,(k,v)=>{
    if(SKIP.has(k)) return undefined;
    if(typeof v==='number') return Number.isInteger(v)?v:Math.round(v*100)/100;
    if(k==='res') return (v as number[]).map(n=>Number.isFinite(n)?n:-1);
    return v;
  }));
}
