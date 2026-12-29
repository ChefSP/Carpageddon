// Trzy małe misje na dziś — u wszystkich te same, losowane z daty.
import { daySeed } from './daily';

export type MissionId='kills'|'vehicles'|'jumps'|'dash'|'bombs'|'pickups'|'waves'|'boss'|'score'|'combo'|'horn';
export interface Mission { id:MissionId; text:string; goal:number; reward:number; max?:boolean; } // max: liczy się najlepsza jedna gra

export const MISSIONS:Mission[]=[
  {id:'kills', text:'Pokonaj 80 karpi', goal:80, reward:120},
  {id:'vehicles', text:'Rozwal 4 pojazdy', goal:4, reward:120},
  {id:'jumps', text:'Przeskocz 6 przeszkód', goal:6, reward:120},
  {id:'dash', text:'Użyj szarży 12 razy', goal:12, reward:90},
  {id:'bombs', text:'Rzuć 5 bombek', goal:5, reward:90},
  {id:'pickups', text:'Zbierz 8 znajdziek', goal:8, reward:100},
  {id:'waves', text:'Odeprzyj 5 fal', goal:5, reward:150},
  {id:'boss', text:'Pokonaj bossa', goal:1, reward:200},
  {id:'score', text:'Zdobądź 15000 punktów w jednej grze', goal:15000, reward:150, max:true},
  {id:'combo', text:'Zrób combo ×25', goal:25, reward:130, max:true},
  {id:'horn', text:'Zatrąb 10 razy', goal:10, reward:60},
];

export function dailyMissions(day:string):Mission[]{
  let a=daySeed('misje '+day);
  const rnd=()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
  const bag=[...MISSIONS], out:Mission[]=[];
  while(out.length<3) out.push(bag.splice(Math.floor(rnd()*bag.length),1)[0]);
  return out;
}

export interface MissionState { day:string; prog:number[]; }
/** Dolicza postęp; zwraca misje ukończone właśnie teraz. Nowy dzień zeruje liczniki. */
export function advanceMission(st:MissionState,day:string,id:MissionId,n:number):Mission[]{
  if(st.day!==day){ st.day=day; st.prog=[0,0,0]; }
  const done:Mission[]=[];
  dailyMissions(day).forEach((m,i)=>{
    const before=st.prog[i]||0;
    if(m.id!==id||before>=m.goal) return;
    st.prog[i]=Math.min(m.goal,m.max?Math.max(before,n):before+n);
    if(st.prog[i]>=m.goal) done.push(m);
  });
  return done;
}
