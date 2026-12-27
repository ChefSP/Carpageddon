/// <reference types="vite/client" />
// Start gry: „dotknij, aby zacząć” → animacja logo studia → komiks (za pierwszym razem).
// Własne obrazki: client/grafika/logo-studia.png oraz komiks-1.png … komiks-5.png
import { STUDIO } from '../../shared/credits';
import type { AudioSys } from '../audio/audio';

const PICS=Object.fromEntries(Object.entries(import.meta.glob('../grafika/*.{png,jpg,jpeg,webp,svg}',{eager:true,query:'?url',import:'default'}) as Record<string,string>)
  .map(([path,url])=>[path.split('/').pop()!.replace(/\.[^.]+$/,'').toLowerCase(),url]));

/* ---------- rysunki komiksu (SVG 400×250) ---------- */
const carp=(x:number,y:number,s:number,flip=false,body='#e2913a',crown=false)=>`<g transform="translate(${x} ${y}) scale(${flip?-s:s} ${s})">
  <path d="M-34 0 L-56 -18 L-50 0 L-56 18 Z" fill="${body}"/><ellipse rx="38" ry="22" fill="${body}"/><ellipse cy="7" rx="30" ry="12" fill="#f4d9a0"/>
  <path d="M-10 -20 Q4 -38 18 -18 Z" fill="#a85f22"/><circle cx="20" cy="-6" r="8" fill="#fff"/><circle cx="22" cy="-5" r="4" fill="#111"/><path d="M10 -17 L32 -11" stroke="#111" stroke-width="3"/>
  <path d="M30 6 Q38 10 36 2" stroke="#7a3a10" stroke-width="3" fill="none"/><path d="M34 8 q6 10 0 14 M28 11 q2 11 -5 14" stroke="#a85f22" stroke-width="2" fill="none"/>
  ${crown?'<path d="M-4 -24 L-8 -48 L4 -36 L12 -54 L20 -36 L32 -48 L28 -22 Z" fill="#ffd21a" stroke="#a77a00" stroke-width="2"/>':''}</g>`;
const tub=(x:number,y:number,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-62 0 H62 L48 38 H-48 Z" fill="#f2f4f8" stroke="#8a93a8" stroke-width="3"/><rect x="-68" y="-7" width="136" height="9" rx="4" fill="#fff" stroke="#8a93a8" stroke-width="2"/><circle cx="-40" cy="42" r="5" fill="#8a93a8"/><circle cx="40" cy="42" r="5" fill="#8a93a8"/></g>`;
const snow=Array.from({length:46},(_,i)=>`<circle cx="${(i*97)%400}" cy="${(i*53)%240}" r="${1+i%3*.6}" fill="#fff" opacity=".7"/>`).join('');
const house=(x:number,y:number,c:string)=>`<g transform="translate(${x} ${y})"><rect x="-26" y="-30" width="52" height="30" fill="${c}"/><path d="M-34 -30 L0 -56 L34 -30 Z" fill="#9a3b2a"/><path d="M-18 -43 L0 -56 L18 -43 Z" fill="#fff"/><rect x="-16" y="-22" width="12" height="12" fill="#ffd880"/><rect x="6" y="-22" width="12" height="12" fill="#ffd880"/></g>`;
const rider=(x:number,y:number,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><circle cx="-36" cy="0" r="18" fill="#16161c" stroke="#777" stroke-width="4"/><circle cx="36" cy="0" r="18" fill="#16161c" stroke="#777" stroke-width="4"/>
  <path d="M-36 0 L-14 -20 H18 L36 0" stroke="#d8332a" stroke-width="12" fill="none"/><path d="M-12 -24 L-6 -58 H12 L18 -28" fill="#8a1f1a"/><path d="M6 -48 L32 -30" stroke="#8a1f1a" stroke-width="9"/><circle cx="3" cy="-68" r="13" fill="#e8b894"/>
  <path d="M-11 -72 Q3 -96 17 -74 Z" fill="#d8332a"/><rect x="-11" y="-76" width="29" height="6" rx="3" fill="#fff"/><circle cx="-13" cy="-82" r="5" fill="#fff"/><rect x="-44" y="-38" width="24" height="18" fill="#8a6434"/></g>`;
const truck=(x:number,y:number,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-70" y="-52" width="96" height="46" fill="#3a7bd8"/><path d="M28 -38 H52 L68 -20 V-6 H28 Z" fill="#c8382e"/><rect x="34" y="-33" width="16" height="12" fill="#bfe4ff"/><circle cx="-44" cy="-4" r="12" fill="#111"/><circle cx="4" cy="-4" r="12" fill="#111"/><circle cx="48" cy="-4" r="12" fill="#111"/></g>`;
const art=(bg:string,body:string)=>`<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="250" fill="${bg}"/>${body}</svg>`;

export const PANELS:{text:string;svg:string}[]=[
  {text:'23 grudnia, wieczór. W tysiącach wanien karpie czekają na Wigilię. Nie wszystkie zamierzają czekać spokojnie.',
   svg:art('#27405e',`<rect y="190" width="400" height="60" fill="#8a6a4a"/><rect x="270" y="34" width="86" height="72" fill="#0d1530" stroke="#c9b48a" stroke-width="6"/><circle cx="332" cy="56" r="9" fill="#fff6b0"/>${carp(150,132,1.15)}${tub(150,148,1.4)}${carp(322,184,.55,true)}${tub(322,192,.6)}`)},
  {text:'Największy z nich założył koronę i ogłosił: „W tym roku to ludzie trafią do wanny!”',
   svg:art('#3a1030',`<g opacity=".35">${Array.from({length:12},(_,i)=>`<path d="M200 130 L${200+Math.cos(i*.524)*320} ${130+Math.sin(i*.524)*320} L${200+Math.cos(i*.524+.25)*320} ${130+Math.sin(i*.524+.25)*320} Z" fill="#ff7a30"/>`).join('')}</g>${carp(200,140,2.4,false,'#d9a520',true)}${carp(52,222,.9)}${carp(348,224,.9,true)}${carp(110,238,.7)}${carp(290,240,.7,true)}`)},
  {text:'Nocą karpie wyrwały korki, porwały ciężarówki i wyjechały na drogi. Chcą odwołać Wigilię i zająć wszystkie stoły.',
   svg:art('#0c1230',`${snow}<rect y="180" width="400" height="70" fill="#3a3d46"/><path d="M0 214 H400" stroke="#ffe040" stroke-width="4" stroke-dasharray="26 20"/>${house(46,180,'#8fb0c8')}${house(350,180,'#d8c070')}${truck(196,212,1.3)}${carp(150,134,.7)}${carp(196,126,.6)}${carp(300,206,.6,true)}`)},
  {text:'W kuchni babci dzwoni telefon. „Zbyszek! Bez Wigilii nie ma świąt, a drogi są pełne ryb!”',
   svg:art('#d9b98a',`<rect y="186" width="400" height="64" fill="#7a5432"/><rect x="30" y="150" width="220" height="14" fill="#c8382e"/><ellipse cx="90" cy="148" rx="34" ry="7" fill="#fff"/><ellipse cx="84" cy="142" rx="13" ry="8" fill="#f4e3b0"/><ellipse cx="102" cy="142" rx="13" ry="8" fill="#f4e3b0"/><rect x="50" y="164" width="12" height="60" fill="#5a3a22"/><rect x="220" y="164" width="12" height="60" fill="#5a3a22"/>
     <circle cx="310" cy="100" r="34" fill="#f0c8a4"/><circle cx="310" cy="62" r="17" fill="#cfd3da"/><path d="M272 190 Q272 130 310 134 Q348 130 348 190 Z" fill="#5a7a4a"/><circle cx="298" cy="98" r="9" fill="none" stroke="#333" stroke-width="3"/><circle cx="322" cy="98" r="9" fill="none" stroke="#333" stroke-width="3"/><ellipse cx="310" cy="118" rx="8" ry="6" fill="#7a2a20"/><path d="M262 92 q-16 20 4 44" stroke="#222" stroke-width="12" fill="none" stroke-linecap="round"/>
     <path d="M250 60 l-18 -10 M246 82 h-20 M258 40 l-10 -16" stroke="#7a2a20" stroke-width="4"/>`)},
  {text:'Kurier Zbyszek ma motor, pistolet dziadka i zero cierpliwości. Karpie wracają do wanien. Ruszamy!',
   svg:art('#ff9a4a',`<circle cx="200" cy="170" r="92" fill="#ffd23f"/><rect y="196" width="400" height="54" fill="#3a3d46"/><path d="M0 226 H400" stroke="#fff" stroke-width="4" stroke-dasharray="30 22"/><path d="M20 150 H110 M40 176 H128 M10 196 H90" stroke="#fff" stroke-width="5" opacity=".8"/>${rider(205,204,1.5)}${carp(360,150,.7,true)}${carp(338,100,.5,true)}`)},
];

const el=(cls:string,html:string)=>{ const d=document.createElement('div'); d.id=cls; d.innerHTML=html; document.body.appendChild(d); return d; };

/** Komiks: dotknięcie = następny kadr. Nagrania: komiks-1 … komiks-5. */
export function showComic(audio:AudioSys,done:()=>void){
  let i=0, at=0;
  const box=el('comic',`<div class="page"><div class="pic"></div><p></p></div><div class="row"><span class="dots"></span><button class="skip">Pomiń ⏭</button><button class="primary next">Dalej ▶</button></div>`);
  const show=()=>{
    const p=PANELS[i], own=PICS['komiks-'+(i+1)];
    box.querySelector('.pic')!.innerHTML=own?`<img src="${own}" alt="">`:p.svg;
    box.querySelector('p')!.textContent=p.text;
    box.querySelector('.dots')!.textContent=`${i+1}/${PANELS.length}`;
    const page=box.querySelector<HTMLElement>('.page')!; page.style.animation='none'; void page.offsetWidth; page.style.animation='';
    at=performance.now(); audio.voice('komiks-'+(i+1));
  };
  const end=()=>{ removeEventListener('keydown',key,true); audio.stopVoice(); box.remove(); done(); };
  const next=()=>{ if(performance.now()-at<250) return; if(++i>=PANELS.length) end(); else show(); };
  const key=(e:KeyboardEvent)=>{ e.stopPropagation(); if(e.code==='Escape') end(); else if(['Enter','Space','ArrowRight'].includes(e.code)){ e.preventDefault(); next(); } };
  addEventListener('keydown',key,true);
  box.addEventListener('click',e=>{ audio.unlock(); (e.target as HTMLElement).closest('.skip')?end():next(); });
  show();
}

/** Logo studia wkręca się na ekran. */
function showLogo(audio:AudioSys,done:()=>void){
  const own=PICS['logo-studia'];
  const badge=`<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="#d8332a"/><circle cx="100" cy="100" r="84" fill="#fff4d8"/><circle cx="100" cy="100" r="76" fill="#1b2a4a"/>${carp(108,78,1.15)}<text x="100" y="142" text-anchor="middle" font-family="Impact,sans-serif" font-size="34" fill="#ffd23f">${STUDIO}</text><text x="100" y="163" text-anchor="middle" font-family="Impact,sans-serif" font-size="17" fill="#fff" letter-spacing="5">STUDIO</text></svg>`;
  const box=el('logoanim',`<div class="rays"></div><div class="coin">${own?`<img src="${own}" alt="">`:badge}</div><p>przedstawia</p>`);
  audio.play('logo');
  let over=false;
  const end=()=>{ if(over) return; over=true; box.classList.add('out'); setTimeout(()=>{ box.remove(); done(); },350); };
  const t=setTimeout(end,3600);
  setTimeout(()=>box.addEventListener('click',()=>{ clearTimeout(t); end(); }),400);
}

export function runIntro(audio:AudioSys,opts:{comic:boolean;langs:[string,string][];lang:string;setLang:(l:string)=>void},done:()=>void){
  const gate=el('gate',`<h1>CARPAGEDDON</h1><button class="primary">▶ Dotknij, aby zacząć</button><div class="row">${opts.langs.map(([id,name])=>`<button data-l="${id}" class="${id===opts.lang?'sel':''}">${name}</button>`).join('')}</div>`);
  gate.addEventListener('click',e=>{
    const l=(e.target as HTMLElement).closest<HTMLElement>('[data-l]')?.dataset.l;
    if(l){ opts.setLang(l); gate.querySelectorAll('[data-l]').forEach(b=>b.classList.toggle('sel',(b as HTMLElement).dataset.l===l)); return; }
    audio.unlock(); gate.remove();
    showLogo(audio,()=>opts.comic?showComic(audio,done):done());
  });
}
