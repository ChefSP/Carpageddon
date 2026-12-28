// Samouczek przy pierwszej grze: po jednej podpowiedzi, znika po wykonaniu ruchu.
import type { Input } from '../../shared/types';

const get=()=>{ try{ return localStorage.getItem('carp.tut'); }catch{ return '1'; } };
const set=(v:string|null)=>{ try{ v===null?localStorage.removeItem('carp.tut'):localStorage.setItem('carp.tut',v); }catch{} };
export const resetTutorial=()=>set('again');

type Step={key:string;touch:string;button?:string;done:(i:Input)=>boolean;need:number};
const STEPS:Step[]=[
  {key:'Jazda: W A S D albo strzałki. Spróbuj!',touch:'Jazda: przesuwaj lewym kciukiem. Spróbuj!',done:i=>!!(i.sx||i.sz),need:1.2},
  {key:'Skok: Spacja. Przeskocz przeszkodę!',touch:'Skok: przycisk SKOK. Przeskocz przeszkodę!',button:'jump',done:i=>i.jump,need:0},
  {key:'Szarża: Shift. Unik i taran w jednym.',touch:'Szarża: przycisk SZARŻA. Unik i taran w jednym.',button:'boost',done:i=>i.boost,need:0},
  {key:'Strzelaj: celuj myszką i trzymaj lewy przycisk.',touch:'Strzelasz sam. Stuknij palcem w cel, żeby wycelować.',done:i=>i.fire,need:1.5},
];
let box:HTMLElement|null=null, step=0, held=0, wait=0, shown=0, touch=false;
const clear=()=>document.querySelectorAll('.tutglow').forEach(e=>e.classList.remove('tutglow'));
function paint(){
  const s=STEPS[step]; held=0; shown=0; clear();
  box!.querySelector('p')!.textContent=touch?s.touch:s.key; box!.querySelector('small')!.textContent=`${step+1}/${STEPS.length}`;
  if(touch&&s.button) document.querySelector(`[data-t=${s.button}]`)?.classList.add('tutglow');
}
export function startTutorial(isTouch:boolean,games:number){
  stopTutorial(); const v=get(); if(v&&v!=='again') return; if(!v&&games>0) return;
  touch=isTouch; step=0; wait=2; box=document.createElement('div'); box.id='tut'; box.className='hidden';
  box.innerHTML='<small></small><p></p><button>Pomiń samouczek</button>';
  box.querySelector('button')!.addEventListener('click',()=>{ set('1'); stopTutorial(); });
  document.body.appendChild(box); paint();
}
export function tickTutorial(input:Input,dt:number){
  if(!box) return;
  if(wait>0){ wait-=dt; if(wait>0) return; box.classList.remove('hidden','ok'); paint(); return; }
  const s=STEPS[step]; shown+=dt; if(s.done(input)) held+=dt||.02;
  if((held>0&&held>=s.need)||shown>15){
    if(++step>=STEPS.length){ set('1'); return stopTutorial(); }
    box.classList.add('ok'); clear(); wait=.8;
  }
}
export function stopTutorial(){ box?.remove(); box=null; clear(); }
