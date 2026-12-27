// Tryb foto: gra stoi, kamerę obracasz palcem lub myszą, a na koniec zapisujesz obrazek.
import type { GameView } from '../render/view';

const FILTERS:[string,string][]=[['Zwykłe','none'],['Czarno-białe','grayscale(1) contrast(1.1)'],['Sepia','sepia(.9)'],['Soczyste','saturate(1.8) contrast(1.15)'],['Noc','brightness(.7) hue-rotate(200deg) saturate(1.3)']];
let box:HTMLElement|null=null;
export const inPhoto=()=>!!box;

export function openPhoto(view:GameView,canvas:HTMLCanvasElement,onClose:()=>void){
  if(box) return;
  view.photo={yaw:.6,pitch:.22,dist:9};
  let filter=0;
  const b=box=document.createElement('div'); b.id='photo';
  b.innerHTML=`<p>Przeciągnij, żeby obracać. Kółko lub dwa palce: przybliżenie.</p><div class="row"><button data-f="filter">Filtr: <span>Zwykłe</span></button><button class="primary" data-f="save">💾 Zapisz zdjęcie</button><button data-f="close">Wróć</button></div>`;
  document.body.appendChild(b); document.body.classList.add('photo');
  const points=new Map<number,{x:number;y:number}>(); let pinch=0;
  const zoom=(k:number)=>{ view.photo!.dist=Math.max(3.5,Math.min(30,view.photo!.dist*k)); };
  b.addEventListener('pointerdown',e=>{ if((e.target as HTMLElement).closest('button')) return; points.set(e.pointerId,{x:e.clientX,y:e.clientY}); try{ b.setPointerCapture(e.pointerId); }catch{} });
  b.addEventListener('pointermove',e=>{
    const p=points.get(e.pointerId), ph=view.photo; if(!p||!ph) return;
    if(points.size===1){ ph.yaw-=(e.clientX-p.x)*.008; ph.pitch=Math.max(.02,Math.min(1.35,ph.pitch+(e.clientY-p.y)*.006)); }
    p.x=e.clientX; p.y=e.clientY;
    if(points.size===2){ const [a,c]=[...points.values()], d=Math.hypot(a.x-c.x,a.y-c.y); if(pinch) zoom(pinch/d); pinch=d; }
  });
  const up=(e:PointerEvent)=>{ points.delete(e.pointerId); pinch=0; };
  b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up);
  b.addEventListener('wheel',e=>{ e.preventDefault(); zoom(e.deltaY>0?1.1:.9); },{passive:false});
  const close=()=>{ removeEventListener('keydown',key,true); view.photo=undefined; canvas.style.filter=''; b.remove(); box=null; document.body.classList.remove('photo'); onClose(); };
  const key=(e:KeyboardEvent)=>{ e.stopPropagation(); if(e.code==='Escape') close(); };
  addEventListener('keydown',key,true);
  b.addEventListener('click',e=>{
    const f=(e.target as HTMLElement).closest<HTMLElement>('[data-f]')?.dataset.f;
    if(f==='close') close();
    if(f==='filter'){ filter=(filter+1)%FILTERS.length; canvas.style.filter=FILTERS[filter][1]; b.querySelector('[data-f=filter] span')!.textContent=FILTERS[filter][0]; }
    if(f==='save') savePhoto(view,FILTERS[filter][1]);
  });
}
function savePhoto(view:GameView,filter:string){
  const src=view.snapshot(), out=document.createElement('canvas'); out.width=src.width; out.height=src.height;
  const g=out.getContext('2d')!; if('filter' in g) g.filter=filter; g.drawImage(src,0,0); // kopia od razu po narysowaniu klatki
  g.filter='none'; g.font=`bold ${Math.round(out.height/24)}px Impact, sans-serif`; g.fillStyle='#ffd23f'; g.strokeStyle='#000'; g.lineWidth=4; g.textAlign='right';
  g.strokeText('CARPAGEDDON',out.width-20,out.height-20); g.fillText('CARPAGEDDON',out.width-20,out.height-20);
  out.toBlob(async blob=>{
    if(!blob) return;
    const name=`carpageddon-${Date.now()}.png`, file=new File([blob],name,{type:'image/png'});
    // na telefonie okno udostępniania pozwala zapisać do galerii
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){ try{ await navigator.share({files:[file]}); }catch{} return; }
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  },'image/png');
}
