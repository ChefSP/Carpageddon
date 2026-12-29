import { ACHIEVEMENTS, BIKES, PAINTS, TONES, type Stats, type Upgrades } from '../../shared/data';
import type { Loadout, Score } from '../../shared/types';

export interface Save { name:string; scales:number; bike:number; color:number; bikes:number[]; weapons:number[]; upgrades:Upgrades; stats:Stats; ach:string[]; level:number; scores:Score[]; secrets:string[]; rebirth:number; rebirthKing:number; hat:string; suit:number; helm:number; tone:number; curses:string[]; missions:{day:string;prog:number[]};
  settings:{music:number;sfx:number;quality:'low'|'medium'|'high';shake:boolean;numbers:boolean;roadMode:'front'|'always'|'never';roadV?:number}; }
const KEY='carpageddon.save.v1';
const fresh=():Save=>({name:'Zbyszek',scales:0,bike:0,color:PAINTS[0],bikes:[0],weapons:[0,1],upgrades:{},stats:{kills:0,vehicles:0,bosses:0,bestCombo:0,gold:0,king:0,games:0},ach:[],level:0,scores:[],secrets:[],rebirth:0,rebirthKing:0,hat:'auto',suit:-1,helm:-1,tone:TONES[0],curses:[],missions:{day:'',prog:[]},settings:{music:.45,sfx:.7,quality:'high',shake:true,numbers:true,roadMode:'always',roadV:1}});
export function loadSave():Save{
  const d=fresh();
  try{ const s=JSON.parse(localStorage.getItem(KEY)||'null'); if(s&&typeof s==='object'){ const out={...d,...s,stats:{...d.stats,...s.stats},settings:{...d.settings,...s.settings}}; if(!BIKES[out.bike]) out.bike=0; if(!s.settings?.roadV) out.settings.roadMode='always'; return out; } }catch{}
  return d;
}
let hook=()=>{};
export const onPersist=(fn:()=>void)=>{ hook=fn; };
export function persist(s:Save){ try{ localStorage.setItem(KEY,JSON.stringify(s)); }catch{} hook(); }
/** Podmienia postęp (np. z konta), zostawiając ustawienia tego urządzenia. */
export function applySave(t:Save,data:Partial<Save>){ const d=fresh(), settings=t.settings; Object.assign(t,d,data,{stats:{...d.stats,...data.stats},settings}); if(!BIKES[t.bike]) t.bike=0; }
export const resetSave=(t:Save)=>applySave(t,{});
export const loadout=(s:Save):Loadout=>({name:s.name,bike:s.bike,color:s.color,upgrades:s.upgrades,weapons:s.weapons,rebirth:s.rebirth,hat:s.hat,suit:s.suit,helm:s.helm,tone:s.tone});
/** Odrodzenie dostępne po pokonaniu Króla Karpi (od ostatniego odrodzenia). */
export const canRebirth=(s:Save)=>s.stats.king>s.rebirthKing&&s.rebirth<10;
export function rebirth(s:Save){
  if(!canRebirth(s)) return false;
  const {name,color,hat,suit,helm,tone,stats,ach,scores,secrets,missions}=s, next=s.rebirth+1;
  applySave(s,{name,color,hat,suit,helm,tone,stats,ach,scores,secrets,missions,rebirth:next,rebirthKing:stats.king}); return true;
}
/** Zaczyna wszystko od zera (zostaje tylko nick i ustawienia urządzenia). */
export function restart(s:Save){ applySave(s,{name:s.name}); }
export const unlocked=(s:Save,c:{ach?:string;rebirth?:number})=>(!c.ach||s.ach.includes(c.ach))&&(!c.rebirth||s.rebirth>=c.rebirth);
export function checkAchievements(s:Save){ const got=[]; for(const a of ACHIEVEMENTS) if(!s.ach.includes(a.id)&&a.check(s.stats)){ s.ach.push(a.id); s.scales+=100; got.push(a.name); } return got; }
