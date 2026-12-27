// Wyzwanie dnia: jeden dzień (czasu polskiego) = jedno ziarno losowości = ta sama trasa dla wszystkich.
import { LEVELS } from './data';
export const dayKey=(d=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(d);
export function daySeed(day:string){ let h=2166136261; for(const c of day) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; }
export const dayLevel=(day:string)=>daySeed(day)%LEVELS.length;
