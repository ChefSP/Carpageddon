// Sterowanie na telefonie: joystick z lewej, przyciski z prawej, strzelanie samo (albo palcem w cel).
export const isTouch=matchMedia('(pointer:coarse)').matches;

export const touch={ x:0, y:0, aim:null as null|{x:number;y:number}, auto:true, back:false, taps:new Set<'jump'|'boost'|'bomb'>(), weaponStep:0 };
export function resetTouch(){ touch.x=touch.y=0; touch.aim=null; touch.back=false; touch.taps.clear(); touch.weaponStep=0; document.querySelector<HTMLElement>('#stick i')?.style.removeProperty('transform'); }

export function initTouch(canvas:HTMLElement,unlock:()=>void,pause:()=>void){
  if(!isTouch) return;
  document.body.classList.add('touch');
  const $=(s:string)=>document.querySelector(s) as HTMLElement;
  addEventListener('touchend',unlock); // iOS włącza dźwięk dopiero po puszczeniu palca
  const R=55, zone=$('#stickzone'), stick=$('#stick'), knob=$('#stick i');
  let joyId=-1, cx=0, cy=0;
  const move=(e:PointerEvent)=>{ let dx=e.clientX-cx, dy=e.clientY-cy; const d=Math.hypot(dx,dy); if(d>R){ dx*=R/d; dy*=R/d; } knob.style.transform=`translate(${dx}px,${dy}px)`;
    const axis=(v:number)=>Math.abs(v)<.18?0:Math.max(-1,Math.min(1,v*1.25)); touch.x=axis(dx/R); touch.y=axis(dy/R); };
  zone.addEventListener('pointerdown',e=>{ e.preventDefault(); unlock(); if(joyId>=0) return; joyId=e.pointerId; zone.setPointerCapture(joyId); cx=e.clientX; cy=e.clientY; stick.style.left=cx+'px'; stick.style.top=cy+'px'; stick.classList.add('on'); move(e); });
  zone.addEventListener('pointermove',e=>{ if(e.pointerId===joyId) move(e); });
  const end=(e:PointerEvent)=>{ if(e.pointerId!==joyId) return; joyId=-1; touch.x=touch.y=0; knob.style.transform=''; stick.classList.remove('on'); stick.style.left=stick.style.top=''; };
  zone.addEventListener('pointerup',end); zone.addEventListener('pointercancel',end);

  let aimId=-1;
  canvas.addEventListener('pointerdown',e=>{ e.preventDefault(); unlock(); aimId=e.pointerId; canvas.setPointerCapture(aimId); touch.aim={x:e.clientX,y:e.clientY}; });
  canvas.addEventListener('pointermove',e=>{ if(e.pointerId===aimId&&touch.aim) touch.aim={x:e.clientX,y:e.clientY}; });
  const lift=(e:PointerEvent)=>{ if(e.pointerId===aimId){ aimId=-1; touch.aim=null; } };
  canvas.addEventListener('pointerup',lift); canvas.addEventListener('pointercancel',lift);

  for(const b of document.querySelectorAll<HTMLElement>('#touch [data-t]')){
    const t=b.dataset.t!;
    b.addEventListener('pointerdown',e=>{ e.preventDefault(); unlock(); b.classList.add('down'); b.setPointerCapture(e.pointerId);
      if(t==='jump'||t==='boost'||t==='bomb') touch.taps.add(t);
      else if(t==='weapon') touch.weaponStep=1;
      else if(t==='back') touch.back=true;
      else if(t==='auto'){ touch.auto=!touch.auto; b.classList.toggle('off',!touch.auto); }
      else if(t==='pause') pause(); });
    const up=()=>{ b.classList.remove('down'); if(t==='back') touch.back=false; };
    b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up);
  }
}
/** Pełny ekran i poziom — tam, gdzie przeglądarka pozwala (na iPhonie nie). */
export function goFullscreen(){ if(!isTouch||document.fullscreenElement) return; document.documentElement.requestFullscreen?.().then(()=>(screen.orientation as any)?.lock?.('landscape')).catch(()=>{}); }
