import { dailyMissions, advanceMission, type MissionId } from '../shared/missions';
import { dashCost } from '../shared/sim/core';
import { GAS, DASH, LEVELS, WEAPONS, BIKES, PAINTS, UPGRADES, PERKS, RARES, SKIP_SCALES, BOSSES, ENEMIES, ACHIEVEMENTS, upgradeCost, HATS, SKINS, PAINTS as COLORS, TONES, CURSES, curseBonus, EMOTES, type Cosmetic } from '../shared/data';
import { emptyInput, type Input, type State, type Ev, type Mode, type S2C, type RoomInfo, type Score } from '../shared/types';
import { WAVES_PER_LEVEL } from '../shared/sim/step';
import { GameView } from './render/view';
import { Cutscene } from './render/cutscene';
import { PICKUP_INFO } from './render/models';
import { AudioSys } from './audio/audio';
import { LocalSession, NetSession, Connection, type Session } from './net/session';
import { runCheat, CHEAT_HELP } from './ui/cheats';
import { loadSave, persist, loadout, checkAchievements, canRebirth, rebirth, restart, unlocked } from './ui/save';
import { idle, idleFor } from './ui/idle';
import { openShare } from './ui/share';
import { startTutorial, tickTutorial, stopTutorial, resetTutorial } from './ui/tutorial';
import { CREDITS, CONTACT } from '../shared/credits';
import { startI18n, setLang, lang, LANGS, tr } from './ui/i18n';
import { runIntro, showComic } from './ui/intro';
import { openPhoto, inPhoto } from './ui/photo';
import { enablePush, disablePush, pushOn } from './ui/push';
import { CHANGELOG } from '../shared/changelog';
import { dayKey, dayLevel } from '../shared/daily';
import { guideHtml } from './ui/guide';
import { Account } from './ui/account';
import { touch, isTouch, initTouch, resetTouch, goFullscreen } from './ui/touch';

const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector(s) as T;
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const firstRun=(()=>{ try{ return !localStorage.getItem('carpageddon.save.v1'); }catch{ return false; } })();
const save=loadSave(); if(firstRun&&isTouch) save.settings.quality='medium';
const audio=new AudioSys(); audio.sfxVol=save.settings.sfx; audio.musicVol=save.settings.music; audio.lang=lang;
const pickLang=(l:string)=>{ setLang(l); audio.lang=lang; };
const conn=new Connection(); conn.token=()=>account.token;
const account=new Account(save,()=>{ takeFriendLink(); if(account.notice){ alertBox(account.notice,7000); account.notice=''; }
  if(!session&&!(screen!=='account'&&document.activeElement?.tagName==='INPUT')) render(); });
let view:GameView;
let session:Session|null=null;
let screen='main';
let paused=false, ended=false, pauseSettings=false;
let lobbyInfo:Extract<S2C,{t:'lobby'}>|null=null, myNetId=0;
let rooms:RoomInfo[]=[], serverScores:Score[]|null=null, netError='';
let mode:Mode='campaign', startLevel=0;
let lastState:State|null=null;

/* ================= WEJŚCIE ================= */
const keys=new Set<string>(); let mx=innerWidth/2, my=innerHeight*.35, mouseDown=false, weapon=0;
const pressed=new Set<string>();
addEventListener('keydown',e=>{
  if(['INPUT','TEXTAREA'].includes((e.target as HTMLElement).tagName)){ if(e.code==='Enter'&&screen==='account'&&!session) menu.querySelector<HTMLButtonElement>('[data-act=login]')?.click(); return; }
  audio.unlock(); secretKeys(e.code);
  if(e.code==='Backquote'&&session&&!ended){ e.preventDefault(); if(session.online||(session as LocalSession).day) toast('Kody działają tylko w zwykłej grze solo'); else openCheats(); return; }
  if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
  if(!keys.has(e.code)) pressed.add(e.code);
  keys.add(e.code);
  if(cine&&(e.code==='Escape'||e.code==='Enter')) return finishCine();
  if(!credits.classList.contains('hidden')&&e.code==='Escape') return stopCredits();
  if(e.code==='Escape'&&session&&!ended) togglePause();
  if(session){
    const p=lastState?.players.find(p=>p.id===session!.you);
    const n=+e.code.replace('Digit','');
    if(p&&e.code.startsWith('Digit')){
      if(p.offer.length&&n>=1&&n<=p.offer.length) session.perk(p.offer[n-1]);
      else if(p.offer.length&&n===4&&isRare(p.offer)) session.perk('skip');
      else if(p.weapons.includes(n-1)) weapon=n-1;
    }
    if(p&&(e.code==='KeyQ'||e.code==='KeyE')) cycle(p.weapons,e.code==='KeyE'?1:-1);
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{ keys.clear(); mouseDown=false; });
addEventListener('mousemove',e=>{ mx=e.clientX; my=e.clientY; });
addEventListener('mousedown',e=>{ audio.unlock(); if(e.button===0&&(e.target as HTMLElement).id==='game') mouseDown=true; });
addEventListener('mouseup',e=>{ if(e.button===0) mouseDown=false; });
addEventListener('contextmenu',e=>{ if(!['INPUT','TEXTAREA'].includes((e.target as HTMLElement).tagName)) e.preventDefault(); });
addEventListener('wheel',e=>{ const p=lastState?.players.find(p=>p.id===session?.you); if(p&&session) cycle(p.weapons,Math.sign(e.deltaY)); },{passive:true});
function cycle(list:number[],d:number){ const i=list.indexOf(weapon); weapon=list[(i+d+list.length)%list.length]; }
let rmb=false; addEventListener('mousedown',e=>{ if(e.button===2) rmb=true; }); addEventListener('mouseup',e=>{ if(e.button===2) rmb=false; });

function readInput(s:State|null):Input{
  const i=emptyInput(); const k=(...c:string[])=>c.some(x=>keys.has(x));
  const back=rmb||k('KeyC')||touch.back; view.lookBack=back;
  // kamera patrzy w +Z, więc prawa strona ekranu to -X
  i.sx=((k('KeyA','ArrowLeft')?1:0)-(k('KeyD','ArrowRight')?1:0))*(back?-1:1);
  i.sz=((k('KeyW','ArrowUp')?1:0)-(k('KeyS','ArrowDown')?1:0))*(back?-1:1);
  if(touch.x||touch.y){ i.sx=-touch.x*(back?-1:1); i.sz=-touch.y*(back?-1:1); }
  i.boost=k('ShiftLeft','ShiftRight'); i.jump=pressed.has('Space'); i.reload=pressed.has('KeyR'); i.bomb=pressed.has('KeyG')||pressed.has('KeyF'); i.horn=pressed.has('KeyH');
  i.fire=mouseDown||k('KeyJ'); i.weapon=weapon;
  if(s){
    if(!isTouch){ const [x,y,z]=view.aim(mx,my,s); i.ax=x;i.ay=y;i.az=z; }
    else {
      i.jump||=touch.taps.has('jump'); i.boost||=touch.taps.has('boost'); i.bomb||=touch.taps.has('bomb');
      const me=s.players.find(p=>p.id===session!.you);
      if(me&&touch.weaponStep){ cycle(me.weapons,touch.weaponStep); i.weapon=weapon; }
      const hit=touch.aim?view.aim(touch.aim.x,touch.aim.y,s):touch.auto?view.autoAim(s,session!.you):null;
      if(hit){ [i.ax,i.ay,i.az]=hit; i.fire=true; } else if(me){ i.ax=me.x; i.ay=1.2; i.az=me.z+(back?-30:30); }
    }
  }
  touch.taps.clear(); touch.weaponStep=0;
  pressed.clear();
  return i;
}

/* ================= KODY DO TESTÓW ================= */
let cheating=false, cheated=false;
function openCheats(){
  if(cheating) return; cheating=true; keys.clear(); pressed.clear(); mouseDown=false;
  const d=document.createElement('div'); d.className='modal'; d.id='cheats';
  d.innerHTML=`<h2>KODY</h2><input type="text" maxlength="12" placeholder="wpisz i Enter" autocomplete="off"><table>${CHEAT_HELP.map(([c,t])=>`<tr><td class="money">${c}</td><td>${t}</td></tr>`).join('')}</table><p style="font-size:13px">Enter — użyj · Esc — zamknij · gra z kodami nie trafia do rankingu</p>`;
  document.body.appendChild(d);
  const input=d.querySelector('input')!; setTimeout(()=>{ input.value=''; input.focus(); });
  const close=()=>{ cheating=false; d.remove(); };
  input.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.code==='Escape'||e.code==='Backquote'){ e.preventDefault(); close(); }
    if(e.code==='Enter'&&session instanceof LocalSession){ const code=input.value; close(); if(!code.trim()) return; cheated=true; toast(runCheat(code,session.w,save)); persist(save); audio.play('buy'); }
  });
}

/* ================= SEKRETY ================= */
let konami=0, typed=''; const KONAMI=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyB','KeyA'];
let logoClicks=0;
function secret(id:string,reward:number,msg:string){ if(save.secrets.includes(id)) return; save.secrets.push(id); save.scales+=reward; persist(save); audio.play('buy'); alertBox(`SEKRET! ${msg} (+${reward} łusek)`); }
function secretKeys(code:string){
  konami=code===KONAMI[konami]?konami+1:code===KONAMI[0]?1:0;
  if(konami===KONAMI.length){ konami=0; secret('konami',1000,'Kod Dziadka'); }
  typed=(typed+code.replace('Key','')).slice(-6); if(typed==='CHRZAN') secret('chrzan',500,'Tajny przepis na chrzan');
}
function alertBox(t:string,ms=2600){ const d=document.createElement('div'); d.className='modal'; d.style.zIndex='40'; d.innerHTML=`<p class="big">${esc(t)}</p>`; document.body.appendChild(d); setTimeout(()=>d.remove(),ms); }

/* ================= MENU ================= */
const menu=$('#menu');
const isChamp=()=>!!account.nick&&account.nick===account.champ;
const myLook=()=>({color:save.color,hat:save.hat,suit:save.suit,helm:save.helm,tone:save.tone,champ:isChamp()});
const myLoadout=()=>({...loadout(save),champ:isChamp()});
const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0');
const swatches=(attr:string,list:number[],sel:number,same=false)=>`<div class="row">${same?`<div class="swatch same ${sel<0?'sel':''}" data-${attr}="-1" title="Jak motor"></div>`:''}${list.map(c=>`<div class="swatch ${sel===c?'sel':''}" data-${attr}="${c}" style="background:${hex(c)}"></div>`).join('')}</div>`;
function curseHtml(on:string[],host:boolean){
  const b=curseBonus(on);
  return `<h4>Klątwy — dobrowolne ${b?`· łuski +${Math.round(b*100)}%`:''}</h4><div class="grid">${CURSES.map(c=>`<div class="card ${on.includes(c.id)?'sel':''} ${host?'click':''}" ${host?`data-curse="${c.id}"`:''}><h3>${on.includes(c.id)?'☠ ':''}${c.name}</h3><p>${c.desc} <b class="money">+${Math.round(c.bonus*100)}% łusek</b></p></div>`).join('')}</div>`;
}
const toggle=(list:string[],id:string)=>list.includes(id)?list.filter(x=>x!==id):[...list,id];
/* ---------- znajomi ---------- */
let friendsData:{friends:{nick:string;online:boolean;room:{code:string;playing:boolean;full:boolean}|null;today:number}[];requests:string[];info?:string}|null=null, friendsMsg='';
async function loadFriends(action?:{do:string;nick:string}){
  if(!account.token) return;
  const r=await account.friends(action);
  if(r?.status===200){ friendsData=r.data; if(action) friendsMsg=r.data.info||''; }
  else friendsMsg=r?.data?.error||'Brak połączenia z serwerem.';
  if(screen==='lobby'&&!session) render();
  if(screen==='friends'&&!session&&(action||document.activeElement?.id!=='fnick')) render();
}
setInterval(()=>{ if(screen==='friends'&&!session&&!idle()) loadFriends(); },8000);
function friendsHtml(){
  if(!account.nick) return `<div class="screen">${header('ZNAJOMI','team')}<div class="body"><p class="big">Znajomi działają na kontach.</p><p>Załóż konto albo się zaloguj, żeby dodawać graczy po nicku.</p><div class="row"><button class="primary" data-go="account">👤 Konto</button></div></div></div>`;
  const F=friendsData;
  return `<div class="screen">${header('ZNAJOMI','team')}<div class="body"><p class="money">${esc(friendsMsg)}</p><p class="err">${esc(netError)}</p>
    <div class="row"><input type="text" id="fnick" maxlength="14" placeholder="Nick kolegi"><button class="primary" data-act="friendadd">Zaproś</button><button data-act="invitegame">📨 Zaproś przez WhatsApp lub link</button></div>
    ${F?.requests.length?`<h4>Zaproszenia</h4><table>${F.requests.map(n=>`<tr><td>${esc(n)}</td><td><button data-fr="accept" data-nick="${esc(n)}">✓ Przyjmij</button> <button data-fr="decline" data-nick="${esc(n)}">✕</button></td></tr>`).join('')}</table>`:''}
    <h4>Twoi znajomi</h4>${!F?'<p>Łączenie…</p>':!F.friends.length?'<p style="opacity:.7">Jeszcze nikogo. Wpisz nick kolegi (musi mieć konto).</p>':`<table><tr><th>Gracz</th><th>Teraz</th><th>Dzisiejsze wyzwanie</th><th></th></tr>${F.friends.map(f=>`<tr><td><i class="on-dot ${f.online?'on':''}"></i>${f.nick===account.champ?'👑 ':''}${esc(f.nick)}</td>
      <td>${f.room?`${f.room.playing?'gra':'w poczekalni'} ${f.room.full?'(pełny)':`<button data-act="friendjoin" data-code="${esc(f.room.code)}">Dołącz</button>`}`:f.online?'w menu':'offline'}</td><td class="money">${f.today||'—'}</td><td><button data-fr="remove" data-nick="${esc(f.nick)}">Usuń</button></td></tr>`).join('')}</table>`}</div></div>`;
}
function inviteHtml(){
  const list=friendsData?.friends.filter(f=>f.room?.code!==lobbyInfo?.code)||[];
  return list.length?`<h4>Zaproś znajomych</h4><div class="row">${list.map(f=>`<button data-invite="${esc(f.nick)}">🔔 ${esc(f.nick)}</button>`).join('')}</div>`:'';
}
async function invite(nick:string){
  try{ const r=await fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+account.token},body:JSON.stringify({do:'invite',nick})}), j=await r.json(); alertBox(j.info||j.error); }
  catch{ alertBox('Brak połączenia z serwerem.'); }
}
/* ---------- chwalenie się i zaproszenia ---------- */
const gameUrl=(query='')=>location.origin+location.pathname+query;
function brag(){
  const s=lastState, p=s?.players.find(p=>p.id===session?.you); if(!s||!p) return;
  openShare('Pochwal się wynikiem',tr(s.mode==='daily'?`Mam ${p.score} punktów w wyzwaniu dnia Carpageddon! Przebij mnie:`:`Mam ${p.score} punktów w Carpageddonie! Przebij mnie:`),gameUrl());
}
let friendAsked=false;
const friendLink=()=>gameUrl('?friend='+encodeURIComponent(account.nick||''));
/** Wejście z linku „dodaj mnie do znajomych”; bez konta czeka do zalogowania. */
function takeFriendLink(){
  let nick=''; try{ nick=localStorage.getItem('carp.friend')||''; }catch{}
  if(!nick||session) return;
  if(!account.token){ if(!friendAsked){ friendAsked=true; alertBox(`Załóż konto, żeby dodać ${nick} do znajomych.`,4000); show('account'); } return; }
  try{ localStorage.removeItem('carp.friend'); }catch{}
  if(nick===account.nick||!confirm(`Dodać ${nick} do znajomych?`)) return;
  show('friends'); loadFriends({do:'add',nick});
}

/* ---------- konto ---------- */
function profileHtml(){
  const s=save.stats, best=Math.max(0,...save.scores.map(x=>x.score));
  const rows:[string,string|number][]=[['Lokacja',`${save.level+1}/7`],['Odrodzenia',save.rebirth],['Rozegrane gry',s.games],['Pokonane karpie',s.kills],['Pokonani bossowie',s.bosses],['Najlepszy wynik',best],['Najlepsze combo',`×${s.bestCombo}`],['Osiągnięcia',`${save.ach.length}/${ACHIEVEMENTS.length}`]];
  return `<h4>Twój profil</h4><table>${rows.map(([n,v])=>`<tr><td>${n}</td><td class="money">${v}</td></tr>`).join('')}</table>`;
}
const accountManageHtml=()=>`<h4>Zmiana hasła</h4><div class="row"><input type="password" id="oldpass" maxlength="100" placeholder="Obecne hasło" autocomplete="current-password"><input type="password" id="newpass" maxlength="100" placeholder="Nowe hasło (min. 6)" autocomplete="new-password"><button data-act="newpass">Zmień</button></div>
  <h4>Bezpieczeństwo</h4><div class="row"><button data-act="logoutall">Wyloguj inne urządzenia</button><button data-act="logout">Wyloguj</button></div>
  <h4>Usunięcie konta</h4><div class="row"><input type="password" id="delpass" maxlength="100" placeholder="Hasło" autocomplete="current-password"><button data-act="delaccount">🗑 Usuń konto</button></div>`;

/* ---------- napisy końcowe ---------- */
const credits=$('#credits');
function startCredits(){ credits.querySelector('.roll')!.innerHTML=`<h1>CARPAGEDDON</h1>${CREDITS.map(([t,l])=>`<h4>${esc(t)}</h4>${l.map(n=>`<p>${esc(n)}</p>`).join('')}`).join('')}`; credits.classList.remove('hidden'); }
function stopCredits(){ credits.classList.add('hidden'); credits.querySelector('.roll')!.innerHTML=''; }
credits.querySelector('button')!.addEventListener('click',stopCredits); credits.addEventListener('animationend',stopCredits);
function seenVersion(){ try{ return localStorage.getItem('carp.seen'); }catch{ return null; } }
function rebirthCard(){
  const r=save.rebirth, ok=canRebirth(save), n=r+1;
  return `<div class="card ${ok?'sel':''}" style="margin-bottom:12px"><h3>☠ Odrodzenie ${r?`— poziom ${r}`:''}</h3><p>Zaczynasz od zera (łuski, motocykle, broń, ulepszenia, lokacje). Zostają osiągnięcia, statystyki i lakier. Na poziomie ${n}: karpie i bossowie +${35*n}% życia, biją o ${20*n}% mocniej, a łuski z gry +${25*n}%.</p>
    <button data-act="rebirth" ${ok?'':'disabled'}>${r>=10?'Maksymalny poziom':ok?'Odródź się':'🔒 Pokonaj Króla Karpi'}</button></div>`;
}
function cosmeticBtn(c:Cosmetic,sel:boolean,attr:string,dot=''){
  const ok=unlocked(save,c), need=c.ach?`osiągnięcie „${ACHIEVEMENTS.find(a=>a.id===c.ach)!.name}”`:`odrodzenie ${c.rebirth}`;
  return `<button class="${sel?'sel':''}" ${ok?attr:'disabled'}>${dot?`<i class="dot" style="background:${dot}"></i>`:''}${ok?'':'🔒 '}${c.name}${ok?'':`<small>${need}</small>`}</button>`;
}
/* ---------- aplikacja (PWA) ---------- */
let installPrompt:any=null; const standalone=matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches&&!document.fullscreenElement;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const seenIosHint=()=>{ try{ return !!localStorage.getItem('carp.iosHint'); }catch{ return false; } };
// przycisk tylko wtedy, gdy da się zainstalować (po instalacji przeglądarka przestaje to zgłaszać)
const canInstall=()=>!standalone&&(!!installPrompt||(isIOS&&!seenIosHint()));
const refreshMain=()=>{ if((screen==='main'||screen==='more')&&!session) render(); };
addEventListener('beforeinstallprompt',(e:Event)=>{ e.preventDefault(); installPrompt=e; refreshMain(); });
addEventListener('appinstalled',()=>{ installPrompt=null; refreshMain(); });
if(import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch(()=>{});
function show(name:string){ if(name==='changelog'){ try{ localStorage.setItem('carp.seen',CHANGELOG[0].v); }catch{} } screen=name; netError=''; render(); if(name==='leaderboard') fetchScores(); if(name==='multiplayer') connectAndList(); if(name==='daily') loadDaily(); if(name==='friends'){ friendsMsg=''; friendsData=null; loadFriends(); } }
const header=(title:string,back='main',extra='')=>`<header><button data-go="${back}">← Wróć</button><h2>${title}</h2><div>${extra||`<span class="money">🐟 ${save.scales} łusek</span>`}</div></header>`;
const tile=(go:string,title:string,desc:string)=>`<button class="tile" data-go="${go}"><b>${title}</b><span>${desc}</span></button>`;
const modeNames:Record<Mode,string>={campaign:'Droga do Piekła',endless:'Niekończąca Wigilia',bossrush:'Parada Bossów',daily:'Wyzwanie dnia'};
function modeCards(cur:Mode,curLevel:number,host:boolean){
  const desc:Record<Mode,string>={campaign:'Kampania: 7 lokacji, 4 bossów, ratuj Święta.',endless:'Fale bez końca. Co 5 fal boss. Bij rekordy.',bossrush:'Czterech bossów pod rząd. Tylko dla twardzieli.',daily:''};
  const rushLocked=!save.stats.bosses;
  return `<div class="grid">${(Object.keys(modeNames) as Mode[]).filter(m=>m!=='daily').map(m=>{ const lock=m==='bossrush'&&rushLocked; return `<div class="card ${cur===m?'sel':''} ${lock?'lock':host?'click':''}" ${lock||!host?'':`data-mode="${m}"`}><h3>${modeNames[m]}</h3><p>${lock?'🔒 Pokonaj pierwszego bossa.':desc[m]}</p></div>`; }).join('')}</div>
  ${cur==='campaign'?`<h4>Start od lokacji</h4><div class="row">${LEVELS.map((l,i)=>`<button ${i>save.level||!host?'disabled':''} class="${curLevel===i?'sel':''}" data-level="${i}">${i>save.level?'🔒 ':''}${i+1}. ${l.name}</button>`).join('')}</div>`:''}`;
}
const controls=isTouch?`<div>Lewy kciuk: jazda · SKOK i SZARŻA z prawej · strzela samo, a palcem w cel celujesz sam</div>`:`<div><kbd>W A S D</kbd> jazda · <kbd>Mysz</kbd> celowanie i strzał · <kbd>Spacja</kbd> skok · <kbd>Shift</kbd> szarża (unik i taran) · <kbd>W</kbd> przy limicie: pełny gaz · <kbd>G</kbd> bombka<br><kbd>1–6</kbd>/<kbd>Q E</kbd> broń · <kbd>R</kbd> przeładuj · <kbd>PPM</kbd>/<kbd>C</kbd> spójrz w tył · <kbd>H</kbd> klakson · <kbd>Esc</kbd> pauza · <kbd>&#96;</kbd> kody</div>`;

/* ---------- zgłoszenia od graczy ---------- */
const fb={type:'bug',text:'',contact:'',status:'',busy:false};
const fbInfo=()=>`v${CHANGELOG[0].v} · ${innerWidth}×${innerHeight} · ${navigator.userAgent}`.slice(0,200);
function feedbackHtml(){ return `<div class="screen">${header('ZGŁOŚ BŁĄD LUB POMYSŁ','more')}<div class="body">
  <div class="row">${[['bug','🐞 Błąd'],['idea','💡 Pomysł'],['other','✉ Inne']].map(([id,n])=>`<button class="${fb.type===id?'sel':''}" data-fbtype="${id}">${n}</button>`).join('')}</div>
  <textarea id="fbtext" maxlength="1000" rows="6" placeholder="Co się stało albo co dodać?">${esc(fb.text)}</textarea>
  <div class="row"><input type="text" id="fbcontact" maxlength="80" placeholder="E-mail, jeśli chcesz odpowiedź (opcjonalnie)" value="${esc(fb.contact)}"></div>
  <div class="row"><button class="primary" data-act="feedback" ${fb.busy?'disabled':''}>Wyślij</button></div><p class="money">${esc(fb.status)}</p>
  <p style="font-size:13px;opacity:.7">Do zgłoszenia dołączamy nick, wersję gry, rozmiar ekranu i nazwę przeglądarki.</p>
  <h4>Kontakt</h4><p>Możesz też napisać maila:</p><div class="row"><a class="mail" data-raw href="mailto:${CONTACT}?subject=Carpageddon">✉ ${CONTACT}</a></div></div></div>`; }
async function sendFeedback(){
  if(fb.busy) return; fb.busy=true; fb.status='Wysyłam…'; render();
  try{
    const r=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',...(account.token?{Authorization:'Bearer '+account.token}:{})},body:JSON.stringify({type:fb.type,text:fb.text,contact:fb.contact,info:fbInfo()})});
    const j=await r.json().catch(()=>({}));
    if(r.ok){ fb.text=''; fb.status='Dzięki! Zgłoszenie doszło.'; } else fb.status=j.error||'Nie udało się wysłać. Napisz maila.';
  }catch{ fb.status='Nie udało się wysłać. Napisz maila.'; }
  fb.busy=false; if(screen==='feedback'&&!session) render();
}

/** Te same opcje w menu i w pauzie. */
function settingsHtml(){ return `    <h4>Muzyka</h4><input type="range" id="music" min="0" max="1" step=".05" value="${save.settings.music}">
    <h4>Efekty dźwiękowe</h4><input type="range" id="sfx" min="0" max="1" step=".05" value="${save.settings.sfx}">
    <h4>Jakość grafiki</h4><div class="row">${(['low','medium','high'] as const).map((q,i)=>`<button class="${save.settings.quality===q?'sel':''}" data-q="${q}">${['Niska','Średnia','Wysoka'][i]}</button>`).join('')}</div>
    <h4>Rozgrywka</h4><div class="row"><button data-act="shake">Wstrząsy kamery: ${save.settings.shake?'TAK':'NIE'}</button><button data-act="road">Ruch asfaltu: ${{front:'PRZY PRZODZIE',always:'ZAWSZE',never:'NIGDY'}[save.settings.roadMode]}</button><button data-act="numbers">Liczby obrażeń: ${save.settings.numbers?'TAK':'NIE'}</button></div>
    <h4>Sterowanie</h4><p style="line-height:2">${controls}</p><div class="row"><button data-act="tutorial">🎓 Samouczek od nowa</button></div>
    <h4>Język</h4><div class="row" data-raw>${LANGS.map(([id,name])=>`<button class="${id===lang?'sel':''}" data-lang="${id}">${name}</button>`).join('')}</div>
    <h4>Powiadomienia</h4><div class="row">${account.token?`<button data-act="push">🔔 Powiadomienia: ${pushOn()?'TAK':'NIE'}</button>`:'<span>Dostępne po zalogowaniu.</span>'}</div><p style="font-size:13px;opacity:.7">Zaproszenia od znajomych, ogłoszenia i korona za wyzwanie dnia.</p>`; }
function eventText(){
  const b=account.bonus!, t=Math.max(0,Math.ceil((b.until-Date.now())/1000)), two=(n:number)=>String(n).padStart(2,'0');
  const left=(t>=86400?`${Math.floor(t/86400)}d `:'')+`${two(Math.floor(t/3600)%24)}:${two(Math.floor(t/60)%60)}:${two(t%60)}`;
  return `⚡ Wydarzenie: łuski ×${+b.mult} · zostało ${left}`;
}
setInterval(()=>{ const el=document.querySelector('#evtime'); if(!el) return; if(account.bonus&&account.bonus.until>Date.now()) el.textContent=eventText(); else el.remove(); },1000);
function render(){
  if(session){ return renderOverlay(); }
  const S=save;
  const badge=account.requests?`<span class="badge">${account.requests}</span>`:'';
  const unseen=seenVersion()!==CHANGELOG[0].v?' <b class="dot">●</b>':'';
  if(screen==='main') menu.innerHTML=`<div class="main"><h1 class="logo" data-act="logo">CARPA&shy;GEDDON</h1><div class="sub">DROGA DO PIEKŁA</div>
    <button class="primary" data-go="play">▶ GRAJ</button><button data-go="garage">🏍 GARAŻ</button><button data-go="team">👥 EKIPA${badge}</button><button data-go="more">☰ WIĘCEJ${unseen}</button></div>
    <div class="extras">${backRoom()}${missionsHtml()}${account.links.map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(l.label)}</a>`).join('')}</div>
    <div class="announce">${account.news?`<div>📣 ${esc(account.news)}</div>`:''}${account.bonus&&account.bonus.until>Date.now()?`<div id="evtime">${eventText()}</div>`:''}</div>
    <div class="foot"><div class="money">🐟 ${S.scales} łusek · kierowca: ${esc(S.name)}${S.rebirth?` · ☠ ${S.rebirth}`:''}</div>${controls}</div>`;
  else if(screen==='team') menu.innerHTML=`<div class="screen">${header('EKIPA')}<div class="body"><div class="hub">
    ${tile('multiplayer','👥 Multiplayer','Do 4 graczy: szybka gra, pokoje i kody.')}${tile('friends',`🤝 Znajomi${badge}`,'Dodawaj kolegów i dołączaj do ich pokoi.')}${tile('leaderboard','🏆 Ranking','Rekordy i statystyki.')}</div></div></div>`;
  else if(screen==='more') menu.innerHTML=`<div class="screen">${header('WIĘCEJ')}<div class="body"><div class="hub">
    ${tile('settings','⚙ Ustawienia','Dźwięk, grafika, język, powiadomienia.')}${tile('account',`👤 ${account.nick?esc(account.nick):'Konto'}`,'Postęp na każdym urządzeniu.')}${tile('guide','📖 Poradnik','Punkty, łuski, klątwy i reszta.')}${tile('changelog',`📜 Co nowego${unseen}`,`v${CHANGELOG[0].v}`)}${tile('feedback','🐞 Zgłoś błąd / pomysł','Pisz śmiało.')}</div>
    <div class="row" style="margin-top:14px"><button data-act="comic">📖 Komiks</button><button data-act="credits">🎬 Twórcy</button>${canInstall()?'<button data-act="install">📲 Zainstaluj grę</button>':''}</div></div></div>`;
  else if(screen==='play') menu.innerHTML=`<div class="screen">${header('WYBIERZ TRYB')}<div class="body"><div class="hub">${tile('daily','📅 Wyzwanie dnia','Ta sama trasa dla wszystkich. Korona dla najlepszego.')}</div>${modeCards(mode,startLevel,true)}${curseHtml(save.curses,true)}
    <div class="row" style="margin-top:20px"><button class="primary" data-act="solo" style="font-size:28px">▶ ODPAL SILNIK</button></div><p style="opacity:.8;font-size:14px;line-height:2">${controls}</p></div></div>`;
  else if(screen==='garage') menu.innerHTML=`<div class="screen side">${header('GARAŻ')}<div class="body"><div class="row tabs"><button class="sel" data-go="garage">🏍 Motocykle i wygląd</button><button class="" data-go="upgrades">🔧 Ulepszenia i trofea</button></div>
    <h4>Motocykle</h4>${BIKES.map((b,i)=>{ const own=S.bikes.includes(i); return `<div class="card ${S.bike===i?'sel':''}" style="margin-bottom:8px"><h3>${b.name}</h3><p>${b.desc}<br>Pancerz ${b.hp} · Zwrotność ${Math.round(b.handling*100)}% · Przyspieszenie ${Math.round(b.accel*100)}%</p><button data-bike="${i}" ${!own&&S.scales<b.cost?'disabled':''}>${S.bike===i?'✓ Wybrany':own?'Wybierz':`Kup za ${b.cost}`}</button></div>`; }).join('')}
    <h4>Lakier motoru</h4>${swatches('paint',COLORS,S.color)}
    <h4>Strój kierowcy</h4>${swatches('suit',COLORS,SKINS.some(k=>k.color===S.color)?-2:S.suit,true)}
    <h4>Kask</h4>${swatches('helm',COLORS,SKINS.some(k=>k.color===S.color)?-2:S.helm,true)}
    <h4>Kolor skóry</h4>${swatches('tone',TONES,S.tone)}
    <h4>Zestawy (motor, strój i kask naraz)</h4><div class="row">${SKINS.map(k=>cosmeticBtn(k,S.color===k.color,`data-paint="${k.color}"`,`#${k.color.toString(16).padStart(6,'0')}`)).join('')}</div>
    <h4>Czapki</h4><div class="row">${HATS.map(h=>cosmeticBtn(h,S.hat===h.id,`data-hat="${h.id}"`)).join('')}</div>
    <h4>Arsenał</h4>${WEAPONS.map((w,i)=>{ const own=S.weapons.includes(i); return `<div class="card" style="margin-bottom:8px"><h3>${i+1}. ${w.name}</h3><p>${w.desc}</p>${own?'<b class="money">✓ W arsenale</b>':`<button data-weapon="${i}" ${S.scales<w.cost?'disabled':''}>Kup za ${w.cost}</button>`}</div>`; }).join('')}</div></div>`;
  else if(screen==='guide') menu.innerHTML=`<div class="screen">${header('PORADNIK','more')}<div class="body">${guideHtml()}</div></div>`;
  else if(screen==='daily') menu.innerHTML=dailyHtml();
  else if(screen==='feedback') menu.innerHTML=feedbackHtml();
  else if(screen==='friends') menu.innerHTML=friendsHtml();
  else if(screen==='changelog') menu.innerHTML=`<div class="screen">${header('CO NOWEGO','more')}<div class="body">${CHANGELOG.map(c=>`<h4>v${c.v} · ${c.title} · ${c.date}</h4><ul class="log">${c.items.map(i=>`<li>${i}</li>`).join('')}</ul>`).join('')}</div></div>`;
  else if(screen==='account') menu.innerHTML=`<div class="screen">${header('KONTO','more')}<div class="body"><p class="money">${esc(account.status)}</p>
    ${account.nick?`<p class="big">Jesteś zalogowany jako ${esc(account.nick)}</p><p>Postęp zapisuje się na koncie sam. Możesz zalogować się na telefonie albo innym komputerze.</p><div class="row"><button class="primary" data-act="invitegame">📨 Zaproś znajomych</button></div>${profileHtml()}${accountManageHtml()}`
    :`<p>Załóż konto, żeby postęp nie zniknął po aktualizacji, czyszczeniu przeglądarki ani zmianie urządzenia. Obecny postęp przejdzie na nowe konto.</p>
    <div class="row"><input type="text" id="acnick" maxlength="14" placeholder="Nick" autocomplete="username"><input type="password" id="acpass" maxlength="100" placeholder="Hasło (min. 6)" autocomplete="current-password"></div>
    <div class="row"><button class="primary" data-act="register">Załóż konto</button><button data-act="login">Zaloguj</button></div><p style="font-size:13px;opacity:.7">Nie używaj hasła z innych stron. Zapomniane hasło może zresetować właściciel gry.</p>${profileHtml()}`}</div></div>`;
  else if(screen==='upgrades') menu.innerHTML=`<div class="screen">${header('GARAŻ')}<div class="body"><div class="row tabs"><button class="" data-go="garage">🏍 Motocykle i wygląd</button><button class="sel" data-go="upgrades">🔧 Ulepszenia i trofea</button></div>${rebirthCard()}<div class="grid">${UPGRADES.map(u=>{ const l=S.upgrades[u.id]||0, max=l>=u.max, c=upgradeCost(u.id,l); return `<div class="card"><h3>${u.name}</h3><p>${u.desc}</p><div style="color:var(--acc)">${'■'.repeat(l)}${'□'.repeat(u.max-l)}</div><button data-up="${u.id}" ${max||S.scales<c?'disabled':''}>${max?'MAX':`Ulepsz za ${c}`}</button></div>`; }).join('')}</div>
    <h4>Osiągnięcia (+100 łusek każde)</h4><div class="grid">${ACHIEVEMENTS.map(a=>`<div class="card ${S.ach.includes(a.id)?'sel':'lock'}"><h3>${S.ach.includes(a.id)?'🏅 ':''}${a.name}</h3><p>${a.desc}</p></div>`).join('')}</div>
    <h4>Atlas Karpi</h4><div class="grid">${Object.values(ENEMIES).map(e=>`<div class="card"><h3 style="color:#${e.belly.toString(16).padStart(6,'0')}">${e.name}</h3><p>${e.tip}</p></div>`).join('')}</div></div></div>`;
  else if(screen==='leaderboard'){
    const table=(list:Score[])=>list.length?`<table><tr><th>#</th><th>Kierowca</th><th>Punkty</th><th>Karpie</th><th>Fala</th><th>Tryb</th><th>Gracze</th><th>Data</th></tr>${list.slice(0,20).map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.name)}</td><td class="money">${s.score}</td><td>${s.kills}</td><td>${s.wave}</td><td>${modeNames[s.mode]||''}${s.rebirth?` ☠${+s.rebirth}`:''}</td><td>${s.players}</td><td>${esc(s.date)}</td></tr>`).join('')}</table>`:'<p>Jeszcze nic. Ryby czekają.</p>';
    menu.innerHTML=`<div class="screen">${header('RANKING','team')}<div class="body"><h4>Twoje rekordy (ten komputer)</h4>${table(S.scores)}<h4>Ranking serwera (multiplayer)</h4>${serverScores?table(serverScores):`<p>${netError||'Łączenie…'}</p>`}
      <h4>Statystyki</h4><p>Gry: ${S.stats.games} · Karpie: ${S.stats.kills} · Pojazdy: ${S.stats.vehicles} · Bossowie: ${S.stats.bosses} · Najlepsze combo: ×${S.stats.bestCombo}</p></div></div>`; }
  else if(screen==='settings') menu.innerHTML=`<div class="screen">${header('USTAWIENIA','more')}<div class="body">
    <h4>Nick</h4><input type="text" id="nick" maxlength="14" value="${esc(S.name)}">
    ${settingsHtml()}
    <h4>Nowy start</h4><button data-act="restart">🗑 Zresetuj cały postęp</button><p style="font-size:13px;opacity:.7">Kasuje łuski, zakupy, rekordy i osiągnięcia${account.nick?' — także na koncie':''}. Nie da się cofnąć.</p></div></div>`;
  else if(screen==='multiplayer') menu.innerHTML=`<div class="screen">${header('MULTIPLAYER','team')}<div class="body"><p class="err">${esc(netError)}</p>
    <h4>Twój nick</h4><input type="text" id="nick" maxlength="14" value="${esc(S.name)}">
    <h4>Szybka gra i nowe pokoje (do 4 graczy)</h4><div class="row"><button class="primary" data-act="quick">⚡ Szybka gra</button><button data-act="create-public">Nowy publiczny</button><button data-act="create-private">Nowy prywatny 🔒</button></div>
    <h4>Dołącz kodem</h4><div class="row"><input type="text" id="code" class="code" maxlength="4" placeholder="KOD"><button data-act="join">Dołącz</button></div>
    <h4>Publiczne pokoje <button data-act="refresh" style="font-size:12px;padding:2px 8px">odśwież</button></h4>
    ${rooms.length?`<table><tr><th>Kod</th><th>Gospodarz</th><th>Tryb</th><th>Gracze</th><th></th></tr>${rooms.map(r=>`<tr><td>${r.code}</td><td>${esc(r.name)}</td><td>${modeNames[r.mode]}${r.started?' (w trakcie)':''}</td><td>${r.players}/${r.max}</td><td><button data-join="${r.code}">Wejdź</button></td></tr>`).join('')}</table>`:'<p style="opacity:.7">Brak otwartych pokoi — załóż pierwszy!</p>'}</div></div>`;
  else if(screen==='lobby'&&lobbyInfo){
    const L=lobbyInfo, me=L.players.find(p=>p.id===myNetId), host=!!me?.host;
    menu.innerHTML=`<div class="screen">${header(L.isPublic?'POKÓJ PUBLICZNY':'POKÓJ PRYWATNY','leave','<span></span>')}<div class="body"><p class="err">${esc(netError)}</p>
      <div>Kod pokoju — podaj go znajomym:</div><div class="row"><span class="bigcode">${L.code}</span><button data-act="copy">Kopiuj</button><button data-act="inviteroom">📨 Zaproś przez WhatsApp lub link</button></div>
      <h4>Ekipa (${L.players.length}/4)</h4><table>${L.players.map(p=>`<tr><td><span style="color:#${p.color.toString(16).padStart(6,'0')}">●</span> ${esc(p.name)}${p.id===myNetId?' (ty)':''}</td><td>${p.host?'👑 gospodarz':p.ready?'✅ gotowy':'⏳ czeka'}</td></tr>`).join('')}</table>
      <h4>Tryb ${host?'':'(wybiera gospodarz)'}</h4>${modeCards(L.mode,L.level,host)}${curseHtml(L.curses,host)}${inviteHtml()}
      <div class="row" style="margin-top:18px">${host?`<button class="primary" data-act="start" ${L.players.some(p=>!p.host&&!p.ready)?'disabled':''}>▶ START</button>`:`<button class="primary" data-act="ready">${me?.ready?'Anuluj gotowość':'✓ Jestem gotowy'}</button>`}</div></div></div>`;
  }
}

menu.addEventListener('input',e=>{ const t=e.target as HTMLInputElement;
  if(t.id==='fbtext') return void (fb.text=t.value);
  if(t.id==='fbcontact') return void (fb.contact=t.value);
  if(!['nick','music','sfx'].includes(t.id)) return; // pola haseł itp. nie są częścią zapisu
  if(t.id==='nick') save.name=t.value.slice(0,14)||'Zbyszek';
  if(t.id==='music'){ save.settings.music=audio.musicVol=+t.value; audio.volumes(); }
  if(t.id==='sfx'){ save.settings.sfx=audio.sfxVol=+t.value; audio.volumes(); }
  persist(save);
});
menu.addEventListener('click',async e=>{
  audio.unlock();
  const t=(e.target as HTMLElement).closest('[data-go],[data-act],[data-fbtype],[data-lang],[data-invite],[data-curse],[data-fr],[data-suit],[data-helm],[data-tone],[data-mode],[data-level],[data-bike],[data-paint],[data-hat],[data-weapon],[data-up],[data-q],[data-join],[data-perk]') as HTMLElement|null;
  if(!t||(t as HTMLButtonElement).disabled) return;
  const d=t.dataset; audio.play('ui');
  if(d.go){ if(d.go==='leave'){ forgetRoom(); conn.send({t:'leave'}); lobbyInfo=null; return show('multiplayer'); } return show(d.go); }
  if(d.mode){ mode=d.mode as Mode; if(screen==='lobby') conn.send({t:'settings',mode,level:startLevel}); }
  if(d.level){ startLevel=+d.level; if(screen==='lobby') conn.send({t:'settings',mode:lobbyInfo!.mode,level:startLevel}); }
  if(d.bike){ const i=+d.bike; if(!save.bikes.includes(i)){ if(save.scales<BIKES[i].cost) return; save.scales-=BIKES[i].cost; save.bikes.push(i); audio.play('buy'); } save.bike=i; }
  if(d.paint) save.color=+d.paint;
  if(d.suit||d.helm){ if(SKINS.some(k=>k.color===save.color)) save.color=COLORS[0]; if(d.suit) save.suit=+d.suit; if(d.helm) save.helm=+d.helm; } // wybór części zdejmuje zestaw
  if(d.tone) save.tone=+d.tone;
  if(d.curse){ if(screen==='lobby') return conn.send({t:'settings',mode:lobbyInfo!.mode,level:lobbyInfo!.level,curses:toggle(lobbyInfo!.curses,d.curse)}); save.curses=toggle(save.curses,d.curse); }
  if(d.lang) pickLang(d.lang);
  if(d.fbtype){ fb.type=d.fbtype; return render(); }
  if(d.invite) return void invite(d.invite);
  if(d.fr){ if(d.fr==='remove'&&!confirm(`Usunąć ${d.nick} ze znajomych?`)) return; return void loadFriends({do:d.fr,nick:d.nick!}); }
  if(d.hat) save.hat=d.hat;
  if(d.weapon){ const i=+d.weapon; if(!save.weapons.includes(i)&&save.scales>=WEAPONS[i].cost){ save.scales-=WEAPONS[i].cost; save.weapons.push(i); audio.play('buy'); } }
  if(d.up){ const l=save.upgrades[d.up]||0, c=upgradeCost(d.up,l); if(save.scales>=c&&l<UPGRADES.find(u=>u.id===d.up)!.max){ save.scales-=c; save.upgrades[d.up]=l+1; audio.play('buy'); } }
  if(d.q){ save.settings.quality=d.q as 'low'; view.setQuality(d.q); }
  if(d.join) conn.send({t:'join',code:d.join,loadout:myLoadout()});
  switch(d.act){
    case 'logo': if(++logoClicks===12) secret('logo',300,'Karp wigilijny cię pozdrawia'); return;
    case 'solo': return startSolo();
    case 'daily': return startDaily();
    case 'credits': return startCredits();
    case 'feedback': return void sendFeedback();
    case 'brag': return brag();
    case 'invitegame': return openShare('Zaproś znajomych',tr('Zagraj ze mną w Carpageddon! Motocykl kontra karpie:'),account.nick?friendLink():gameUrl());
    case 'inviteroom': return openShare('Zaproś do pokoju',tr(`Wbijaj do mojego pokoju w Carpageddonie, kod ${lobbyInfo!.code}:`),gameUrl('?join='+lobbyInfo!.code));
    case 'tutorial': resetTutorial(); alertBox('Samouczek włączy się przy następnej grze solo.'); return;
    case 'newpass': return void account.manage({do:'password',old:$<HTMLInputElement>('#oldpass').value,password:$<HTMLInputElement>('#newpass').value});
    case 'logoutall': return void account.manage({do:'logoutOthers'});
    case 'delaccount': { const password=$<HTMLInputElement>('#delpass').value; if(!confirm('Usunąć konto na zawsze? Zniknie też lista znajomych.')) return; return void account.manage({do:'delete',password}); }
    case 'friendadd': { const nick=$<HTMLInputElement>('#fnick').value.trim(); if(nick) loadFriends({do:'add',nick}); return; }
    case 'friendjoin': return void conn.open().then(()=>{ conn.hello(); conn.send({t:'join',code:d.code!,loadout:myLoadout()}); }).catch(e=>{ netError=e.message; render(); });
    case 'install': if(installPrompt){ installPrompt.prompt(); installPrompt=null; return render(); } try{ localStorage.setItem('carp.iosHint','1'); }catch{} show('guide'); $('#appinfo').scrollIntoView(); return;
    case 'rejoin': roomKey=savedRoom(); return void reconnect();
    case 'login': case 'register': return void account.enter(d.act,$<HTMLInputElement>('#acnick').value,$<HTMLInputElement>('#acpass').value);
    case 'rebirth': if(!confirm('Odrodzić się? Łuski, motocykle, broń i ulepszenia przepadną.')) return; if(rebirth(save)){ startLevel=0; audio.play('buy'); } break;
    case 'restart': if(!confirm('Zresetować CAŁY postęp?')||!confirm('Na pewno? Tego nie da się cofnąć.')) return; restart(save); startLevel=0; break;
    case 'logout': await disablePush(account.token); return void account.logout();
    case 'shake': save.settings.shake=!save.settings.shake; break;
    case 'road': save.settings.roadMode=save.settings.roadMode==='front'?'always':save.settings.roadMode==='always'?'never':'front'; view.env.roadMode=save.settings.roadMode; break;
    case 'numbers': save.settings.numbers=!save.settings.numbers; break;
    case 'quick': conn.send({t:'quick',loadout:myLoadout()}); break;
    case 'create-public': case 'create-private': conn.send({t:'create',loadout:myLoadout(),isPublic:d.act==='create-public',mode:'campaign',level:0}); break;
    case 'join': conn.send({t:'join',code:$<HTMLInputElement>('#code').value,loadout:myLoadout()}); return;
    case 'refresh': return void connectAndList();
    case 'ready': conn.send({t:'ready',ready:!lobbyInfo?.players.find(p=>p.id===myNetId)?.ready}); return;
    case 'start': conn.send({t:'start'}); return;
    case 'copy': navigator.clipboard?.writeText(lobbyInfo!.code).catch(()=>{}); return;
    case 'resume': return togglePause();
    case 'psettings': pauseSettings=true; break;
    case 'pback': pauseSettings=false; break;
    case 'photo': menu.innerHTML=''; openPhoto(view,$<HTMLCanvasElement>('#game'),()=>render()); return;
    case 'comic': return showComic(audio,()=>{});
    case 'push': { if(pushOn()) await disablePush(account.token); else alertBox(await enablePush(account.token!,lang),4000); break; }
    case 'quit': return quit();
    case 'again': { const s=session!; if(s.online){ conn.send({t:'start'}); return; } const day=(s as LocalSession).day; endSession(); return day?startDaily():startSolo(); }
  }
  persist(save); render();
});

async function connectAndList(){
  try{ await conn.open(); netError=''; conn.hello(); conn.send({t:'list'}); }
  catch(e){ netError=(e as Error).message; if(screen==='multiplayer') render(); }
}
async function fetchScores(){ serverScores=null; try{ await conn.open(); conn.send({t:'scores'}); }catch(e){ netError=(e as Error).message; if(screen==='leaderboard') render(); } }
setInterval(()=>{ if(screen==='multiplayer'&&!session&&!idle(3)&&document.activeElement?.tagName!=='INPUT') conn.send({t:'list'}); },4000);
// po 10 minutach bezczynności rozłączamy się, żeby serwer mógł zasnąć
setInterval(()=>{
  if(!conn.ws||!idleFor(10)||reconnecting||(session?.online&&!ended)) return;
  const wasIn=screen==='lobby'||!!session?.online;
  if(session?.online) endSession();
  forgetRoom(); conn.drop(); lobbyInfo=null; rooms=[];
  if(wasIn){ screen='multiplayer'; netError='Rozłączono po 10 minutach bezczynności.'; render(); }
},60_000);

conn.on=(m:S2C)=>{
  if(m.t==='rooms'){ const same=JSON.stringify(rooms)===JSON.stringify(m.rooms); rooms=m.rooms; if(!same&&screen==='multiplayer'&&!session&&document.activeElement?.tagName!=='INPUT') render(); }
  else if(m.t==='scores'){ serverScores=m.scores; if(screen==='leaderboard'&&!session) render(); }
  else if(m.t==='joined'){ myNetId=m.you; netError=''; }
  else if(m.t==='lobby'){ if(screen!=='lobby'&&account.token) loadFriends(); lobbyInfo=m; mode=m.mode; startLevel=m.level; if(!session){ screen='lobby'; render(); } else if(ended) render(); }
  else if(m.t==='closed'){ forgetRoom(); lobbyInfo=null; if(session?.online){ if(!ended) finishRun(); endSession(); } screen='multiplayer'; render(); }
  else if(m.t==='start'){ if(session) endSession(); begin(new NetSession(conn,myNetId)); }
  else if(m.t==='session') onSession(m);
  else if(m.t==='error'){ if(reconnecting){ answered?.(); return giveUp(m.msg); } netError=m.msg; if(session) toast(m.msg); else render(); }
  else (session as NetSession|null)?.receive?.(m);
};
conn.onClose=()=>{
  if(reconnecting) return;
  if(roomKey&&!ended&&(session?.online||screen==='lobby')) return void reconnect();
  forgetRoom(); netError='Utracono połączenie z serwerem.'; lobbyInfo=null; rooms=[];
  if(session?.online){ endSession(); screen='multiplayer'; render(); } else if(screen==='lobby'){ screen='multiplayer'; render(); }
};

/* ================= PRZEBIEG GRY ================= */
const ALL_PERKS:{id:string;name:string;desc:string;minus?:string}[]=[...PERKS,...RARES];
const isRare=(offer:string[])=>offer.some(id=>RARES.some(r=>r.id===id));
let earned={kills:0,vkills:0,scales:0,gold:0,bosses:0,king:0};
/* ---------- wyzwanie dnia: wszyscy jadą tym samym motocyklem, tą samą trasą ---------- */
let dailyBoard:{day:string;list:{name:string;score:number;kills:number;wave:number}[];last:{name:string;score:number}[]}|null=null, dailyError='';
function startDaily(){ const day=dayKey(); begin(new LocalSession('daily',0,{...myLoadout(),bike:0,upgrades:{},weapons:[0,1,2],rebirth:0},day)); }
type Run={day:string;score:number;kills:number;wave:number};
function pendingRun():Run|null{ try{ const r=JSON.parse(localStorage.getItem('carp.daily')||'null'); return r?.day===dayKey()?r:null; }catch{ return null; } }
function dailyBest(day:string):number{ try{ const r=JSON.parse(localStorage.getItem('carp.best')||'null'); return r?.day===day?+r.score:0; }catch{ return 0; } }
function setPending(r:Run|null){ try{ r?localStorage.setItem('carp.daily',JSON.stringify(r)):localStorage.removeItem('carp.daily'); }catch{} }
/** Wysyła zaległy wynik (jeśli jest konto) i pobiera tabelę. */
async function loadDaily(){
  const run=account.token?pendingRun():null;
  let r=await account.daily(run||undefined);
  if(run&&r&&(r.status===200||r.status===409)) setPending(null); else if(run&&r?.status===401) r=await account.daily();
  if(r?.status===200){ dailyBoard=r.data; dailyError=''; } else dailyError='Nie mogę pobrać rankingu. Spróbuj za chwilę.';
  if(screen==='daily'&&!session) render();
}
function dailyHtml(){
  const day=dayKey(), L=LEVELS[dayLevel(day)], mine=dailyBest(day), b=dailyBoard?.day===day?dailyBoard:null;
  return `<div class="screen">${header('WYZWANIE DNIA','play')}<div class="body"><p class="big">${day.split('-').reverse().join('.')} · start: ${L.name}</p>
    <p>Ta sama trasa dla wszystkich. Wszyscy mają Rometa Komara, trzy bronie i zero ulepszeń. Jedziesz, aż padniesz. Liczy się Twój najlepszy wynik z dzisiaj, próbować możesz do woli. Nowa trasa o północy.</p>
    ${account.champ?`<p class="money">👑 Mistrz z wczoraj: ${esc(account.champ)}</p>`:'<p style="opacity:.75">Zwycięzca dnia dostaje jutro koronę nad głową i 500 łusek.</p>'}
    <div class="row"><button class="primary" data-act="daily" style="font-size:24px">▶ JADĘ</button></div>
    ${mine?`<p class="money">Twój dzisiejszy rekord: ${mine}</p>`:''}${account.nick?'':'<p class="err">Zaloguj się w zakładce KONTO, żeby trafić do rankingu.</p>'}
    <h4>Dzisiejszy ranking</h4>${b?b.list.length?`<table><tr><th>#</th><th>Kierowca</th><th>Punkty</th><th>Karpie</th><th>Fala</th></tr>${b.list.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.name)}</td><td class="money">${+x.score}</td><td>${+x.kills}</td><td>${+x.wave}</td></tr>`).join('')}</table>`:'<p>Nikt jeszcze nie jechał. Bądź pierwszy.</p>':`<p>${dailyError||'Łączenie…'}</p>`}
    ${b?.last.length?`<h4>Ostatnie podium</h4><p>${b.last.map((x,i)=>`${'🥇🥈🥉'.match(/./gu)![i]} ${esc(x.name)} — ${+x.score}`).join(' · ')}</p>`:''}</div></div>`;
}

/* ---------- powrót do pokoju po zerwaniu internetu ---------- */
let roomKey:{code:string;key:string}|null=null, reconnecting=false, answered:(()=>void)|null=null, keptEarned:typeof earned|null=null;
function savedRoom(){ try{ const r=JSON.parse(localStorage.getItem('carp.room')||'null'); return r&&Date.now()-r.at<175_000?r as {code:string;key:string;at:number}:null; }catch{ return null; } }
function keepRoom(){ if(roomKey) try{ localStorage.setItem('carp.room',JSON.stringify({...roomKey,at:Date.now()})); }catch{} }
function forgetRoom(){ roomKey=null; try{ localStorage.removeItem('carp.room'); }catch{} }
setInterval(()=>{ if(!reconnecting&&conn.ws?.readyState===WebSocket.OPEN&&!ended) keepRoom(); },5000);
const backRoom=()=>{ const r=savedRoom(); return r?`<button class="ver back" data-act="rejoin">↩ Wróć do pokoju ${esc(r.code)}</button>`:''; };
async function reconnect(){
  if(reconnecting||!roomKey) return;
  reconnecting=true; $('#reconnect').classList.remove('hidden');
  const until=Date.now()+150_000;
  while(reconnecting&&Date.now()<until){
    try{
      await conn.open(); if(!reconnecting||!roomKey) return;
      const got=new Promise<void>(res=>{ answered=res; setTimeout(res,5000); });
      conn.send({t:'rejoin',code:roomKey.code,key:roomKey.key,loadout:myLoadout()}); await got;
    }catch{ /* jeszcze nie ma sieci */ }
    if(reconnecting) await new Promise(res=>setTimeout(res,2000));
  }
  if(reconnecting) giveUp('Nie udało się wrócić do pokoju.');
}
function giveUp(why:string){
  reconnecting=false; $('#reconnect').classList.add('hidden'); forgetRoom(); conn.send({t:'leave'});
  if(session?.online){ if(!ended) finishRun(); endSession(); }
  lobbyInfo=null; netError=why; if(!session){ screen='multiplayer'; render(); }
}
$('#reconnect button').addEventListener('click',()=>giveUp(''));
function onSession(m:Extract<S2C,{t:'session'}>){
  roomKey={code:m.code,key:m.key}; keepRoom();
  if(!reconnecting) return;
  reconnecting=false; $('#reconnect').classList.add('hidden'); answered?.();
  if(session?.online){ if(m.restored) keptEarned=earned; else if(!ended) finishRun(); session=null; endSession(); }
}

function startSolo(){ begin(new LocalSession(mode,mode==='campaign'?startLevel:0,myLoadout(),undefined,save.curses)); startTutorial(isTouch,save.stats.games); }
function begin(s:Session){
  resetTouch(); goFullscreen(); stopCine(); account.event('game'); session=s; cheating=false; cheated=false; seenRun=null; document.querySelector('#cheats')?.remove(); ended=false; paused=false; weapon=0; earned={kills:0,vkills:0,scales:0,gold:0,bosses:0,king:0}; lastState=null; introLevel=-1; shownPerks=''; $('#perks').dataset.k=''; stopCredits(); emotes.clear(); marks=[]; netError='';
  view.reset(); view.hideMenu(); menu.innerHTML=''; (document.activeElement as HTMLElement)?.blur();
  $('#hud').classList.remove('hidden'); document.body.classList.add('playing'); $('#banner').classList.remove('show'); $('#toast').innerHTML=''; $('#labels').innerHTML=''; floaters=[];
  if(keptEarned){ earned=keptEarned; keptEarned=null; }
}
function endSession(){
  stopTutorial(); stopCine(); session?.destroy(); session=null; cheating=false; document.querySelector('#cheats')?.remove(); view.reset(); $('#hud').classList.add('hidden'); document.body.classList.remove('playing'); menu.innerHTML=''; ended=false; paused=false; mouseDown=false;
}
function quit(){ const online=session?.online; if(online) forgetRoom(); if(!ended) finishRun(); endSession(); lobbyInfo=null; show(online?'multiplayer':'main'); }
function togglePause(){ paused=!paused; pauseSettings=false; render(); }

/** Premia do łusek: odrodzenie, klątwy i wydarzenie ustawione przez właściciela. */
const eventBonus=()=>account.bonus&&account.bonus.until>Date.now()?account.bonus.mult-1:0;
const extraScales=(scales:number,s:State)=>Math.round(scales*(.25*s.rebirth+curseBonus(s.curses||[])+eventBonus()));
/** Zapisuje łupy z rozgrywki (również przy wyjściu w trakcie). */
function finishRun(){
  const s=lastState, p=s?.players.find(p=>p.id===session?.you); if(!s||!p) return [];
  if(cheated){ persist(save); return []; } // testy nie psują rankingu, statystyk ani osiągnięć
  save.scales+=p.scales+extraScales(p.scales,s); save.stats.kills+=p.kills; save.stats.vehicles+=p.vkills; save.stats.bestCombo=Math.max(save.stats.bestCombo,p.bestCombo); save.stats.gold+=p.gold; save.stats.bosses+=earned.bosses; save.stats.king+=earned.king; save.stats.strong=(save.stats.strong||0)+(p.strong||0); save.stats.games++;
  if(p.score>0){ save.scores.push({name:save.name,score:p.score,kills:p.kills,wave:s.waveNum,mode:s.mode,players:s.players.length,date:new Date().toISOString().slice(0,10)}); save.scores.sort((a,b)=>b.score-a.score); save.scores=save.scores.slice(0,20); }
  if(s.mode==='daily'&&session instanceof LocalSession&&session.day){
    const date=session.day; if(p.score>dailyBest(date)) try{ localStorage.setItem('carp.best',JSON.stringify({day:date,score:p.score})); }catch{}
    if(p.score>(pendingRun()?.score||0)) setPending({day:date,score:p.score,kills:p.kills,wave:s.waveNum});
    loadDaily();
  }
  const got=checkAchievements(save); persist(save); return got;
}

function renderOverlay(){
  if(cine) return;
  const s=lastState, p=s?.players.find(p=>p.id===session!.you);
  if(ended&&s&&p){
    const win=s.phase==='win';
    menu.innerHTML=`<div class="modal"><h2>${win?'ŚWIĘTA URATOWANE!':'ZJEDZONY PRZEZ KARPIE'}</h2><p>${win?'Pierwsza gwiazdka świeci. Na stole pierogi. Karpie… w wannach.':'W tym roku karp je ciebie.'}</p>
      <table><tr><td>Punkty</td><td class="money">${p.score}</td></tr><tr><td>Pokonane karpie</td><td>${p.kills}</td></tr><tr><td>Zniszczone pojazdy</td><td>${p.vkills}</td></tr><tr><td>Najlepsze combo</td><td>×${p.bestCombo}</td></tr><tr><td>Zdobyte łuski</td><td class="money">+${p.scales}${extraScales(p.scales,s)?` i +${extraScales(p.scales,s)} premii`:''}</td></tr>
      ${s.players.length>1?s.players.map(q=>`<tr><td>${esc(q.name)}</td><td>${q.score}</td></tr>`).join(''):''}</table>
      <p class="money">${gotAch.map(a=>'🏅 '+esc(a)).join('<br>')}</p>
      ${session!.online?(lobbyInfo?.players.find(q=>q.id===myNetId)?.host?'<button class="primary" data-act="again">↻ Jeszcze raz (cała ekipa)</button>':'<p>Czekaj, aż gospodarz zacznie od nowa…</p>'):'<button class="primary" data-act="again">↻ Jeszcze raz</button>'}
      <button data-act="brag">📣 Pochwal się wynikiem</button><button data-act="quit">Do menu</button></div>`;
  } else if(paused&&pauseSettings) menu.innerHTML=`<div class="modal tall"><h2>USTAWIENIA</h2>${settingsHtml()}<div class="row" style="justify-content:center;margin-top:16px"><button class="primary" data-act="pback">← Wróć</button></div></div>`;
  else if(paused) menu.innerHTML=`<div class="modal"><h2>PAUZA</h2>${session!.online?'<p>W multiplayerze gra toczy się dalej!</p>':''}<p style="line-height:2">${controls}</p>
    ${p?.perks.length?`<p><span>Bonusy:</span> ${[...new Set(p.perks)].map(id=>`<span>${ALL_PERKS.find(x=>x.id===id)!.name}</span> ×${p.perks.filter(x=>x===id).length}`).join(', ')}</p>`:''}
    <button class="primary" data-act="resume">Wracam na drogę</button><button data-act="psettings">⚙ Ustawienia</button>${session!.online?'':'<button data-act="photo">📷 Tryb foto</button>'}<button data-act="quit">Wyjdź do menu (łupy zostają)</button></div>`;
  else menu.innerHTML='';
}
let gotAch:string[]=[];

/* ================= CUTSCENKA ================= */
let cine:Cutscene|null=null, cineStep=0;
function startCine(){ cineStep=0; audio.cine=true; cine=new Cutscene(save.bike,myLook()); $('#cine').classList.remove('hidden'); $('#hud').classList.add('hidden'); menu.innerHTML=''; audio.intensity=0; audio.key=48; audio.bpm=92; }
function stopCine(){ if(!cine) return; cine.dispose(); cine=null; audio.cine=false; audio.stopVoice(); $('#cine').classList.add('hidden'); if(session&&ended) render(); }
/** Koniec finału (obejrzany albo pominięty) — potem lecą napisy. */
function finishCine(){ if(!cine) return; stopCine(); startCredits(); }
$('#cine button').addEventListener('click',finishCine);

/* ================= HUD ================= */
let heartT=0, gasOn=false;
let bannerT=0, introLevel=-1, shownPerks='';
function banner(title:string,sub='',dur=2.6){ const b=$('#banner'); b.innerHTML=`${esc(title)}<small>${esc(sub)}</small>`; b.classList.add('show'); bannerT=dur; }
function toast(t:string){ const d=document.createElement('div'); d.textContent=t; $('#toast').appendChild(d); setTimeout(()=>d.remove(),2600); while($('#toast').children.length>3) $('#toast').firstChild!.remove(); }
let floaters:{el:HTMLElement;x:number;y:number;z:number;t:number}[]=[];
function floater(x:number,y:number,z:number,text:string,cls:string){ if(floaters.length>40) return; const el=document.createElement('div'); el.className='dmg '+cls; el.textContent=text; $('#labels').appendChild(el); floaters.push({el,x:x+(Math.random()-.5),y:y+1,z,t:.7}); }

/* ---------- misje dnia ---------- */
let seenRun:{kills:number;vkills:number}|null=null, missionDirty=0;
function mission(id:MissionId,n=1){
  if(cheated) return;
  for(const d of advanceMission(save.missions,dayKey(),id,n)){ save.scales+=d.reward; audio.play('buy'); toast(`Misja wykonana! +${d.reward} łusek`); }
  missionDirty||=performance.now()+4000;
}
function trackMissions(s:State,p:State['players'][number]){
  if(seenRun){ if(p.kills>seenRun.kills) mission('kills',p.kills-seenRun.kills); if(p.vkills>seenRun.vkills) mission('vehicles',p.vkills-seenRun.vkills); }
  seenRun={kills:p.kills,vkills:p.vkills};
  mission('score',p.score); mission('combo',p.bestCombo);
  if(missionDirty&&performance.now()>missionDirty){ missionDirty=0; persist(save); }
}
function missionsHtml(){
  const day=dayKey(), prog=save.missions.day===day?save.missions.prog:[];
  return `<div class="missions"><h4>MISJE NA DZIŚ</h4>${dailyMissions(day).map((d,i)=>{ const n=prog[i]||0, ok=n>=d.goal;
    return `<div class="mi${ok?' done':''}"><span>${d.text}</span><b>${ok?'✓':`+${d.reward} 🐟`}</b><div class="bar"><i style="width:${Math.min(100,n/d.goal*100)}%"></i></div><small>${Math.floor(n)} / ${d.goal}</small></div>`; }).join('')}</div>`;
}

function onEvents(events:Ev[],s:State){
  const you=session!.you;
  for(const e of events){
    if(!((e.k==='reload'||e.k==='switch'||e.k==='shield')&&e.p!==undefined&&e.p!==you)) audio.play(e.k,e.a);
    if(e.p===you&&(e.k==='dash'||e.k==='throw'||e.k==='horn'||e.k==='pickup'||e.k==='jumped')) mission(e.k==='throw'?'bombs':e.k==='pickup'?'pickups':e.k==='jumped'?'jumps':e.k);
    if(e.k==='cleared') mission('waves'); if(e.k==='bossdead') mission('boss');
    switch(e.k){
      case 'hit': case 'vhit': if(save.settings.numbers&&e.p===you) floater(e.x!,e.y!,e.z!,String(e.a),e.b?'crit':e.k==='vhit'?'veh':''); break;
      case 'wave': banner(`FALA ${e.a}`,e.s); break;
      case 'level': banner(LEVELS[e.a!].name,LEVELS[e.a!].story,5); if(s.mode==='campaign'&&!cheated&&e.a!>save.level){ save.level=e.a!; persist(save); } break;
      case 'cleared': banner('FALA ODPARTA','Wybierz bonus (1, 2, 3)',2); break;
      case 'jumped': if(e.p===you){ floater(e.x!,e.y!,e.z!,`SKOK! +${e.a}`,'jump'); } break;
      case 'strong': banner('KARP DŹWIGAR!','Rzadki siłacz. Ciągnie ciężarówkę i rzuca betonem.',3.5); break;
      case 'bossintro': { const b=BOSSES[e.s as keyof typeof BOSSES]; banner(b.name,b.title,3.8); break; }
      case 'roar': toast('„'+e.s+'”'); break;
      case 'phase': banner(`FAZA ${e.a}`,e.s,2); break;
      case 'bossdead': earned.bosses++; if(e.s==='krol') earned.king++; banner('BOSS POKONANY!',`Nagroda: ${BOSSES[e.s as keyof typeof BOSSES].reward} łusek`,3); break;
      case 'msg': if(e.p===undefined||e.p===you) toast(e.s!); break;
      case 'pickup': if(e.p===you) toast(PICKUP_INFO[e.s!]?.name||e.s!); break;
      case 'down': if(s.players.length>1&&e.p!==you) toast(`${e.s} leży! Podjedź, żeby pomóc.`); break;
      case 'hurt': if(e.p===you){ const v=$('#vignette'); v.style.opacity='1'; setTimeout(()=>v.style.opacity='0',120); if(save.settings.shake) view.fx.shake=Math.min(1,view.fx.shake+.35); } break;
      case 'horn': toast('TRĄĄĄB!'); break;
      case 'emote': emotes.set(e.p!,{t:EMOTES[e.a!]||'',until:performance.now()+2500}); audio.play('ui'); break;
      case 'mark': marks=[...marks.filter(m=>m.p!==e.p),{p:e.p!,x:e.x!,y:e.y!,z:e.z!,a:e.a||0,until:performance.now()+5000}]; audio.play('ui'); break;
      case 'over': case 'win': break;
    }
  }
}

/* ---------- emotki i „pokaż cel” (co-op) ---------- */
const emotes=new Map<number,{t:string;until:number}>();
let marks:{p:number;x:number;y:number;z:number;a:number;until:number}[]=[];
const EKEYS=['7','8','9','0'];
const social=$('#social');
social.innerHTML=EMOTES.map((e,i)=>`<button data-emote="${i}">${e}${EKEYS[i]?`<kbd>${EKEYS[i]}</kbd>`:''}</button>`).join('')+'<button data-mark>🎯<kbd>V</kbd></button>';
function sendMark(){
  if(!session?.online||!lastState||ended) return;
  const hit=isTouch?view.autoAim(lastState,session.you):view.aim(mx,my,lastState);
  if(hit) conn.send({t:'mark',x:hit[0],y:hit[1],z:hit[2]});
}
social.addEventListener('pointerdown',e=>{ const b=(e.target as HTMLElement).closest('button'); if(!b) return; e.preventDefault(); audio.unlock(); b.dataset.emote?conn.send({t:'emote',id:+b.dataset.emote}):sendMark(); });
addEventListener('keydown',e=>{ if(!session?.online||e.repeat||(e.target as HTMLElement).tagName==='INPUT') return;
  const i=EKEYS.indexOf(e.code.replace('Digit','')); if(e.code.startsWith('Digit')&&i>=0) conn.send({t:'emote',id:i}); if(e.code==='KeyV') sendMark(); });
addEventListener('mousedown',e=>{ if(e.button===1&&session?.online){ e.preventDefault(); sendMark(); } });

/** Aktywne boosty: kolorowa poświata dookoła ekranu i duże plakietki z licznikiem. */
let buffKey='';
function buffHud(s:State,p:State['players'][number]){
  const list=([['#ffe040','🔨 RĘKA JAK MŁOT',p.hammer],['#c060ff','×4 OBRAŻENIA',p.quad],['#ff8a20','SZAŁ — bez przeładowań',p.frenzy],['#30e0d0','TARCZA',p.shield]] as const).filter(b=>p.alive&&b[2]>0);
  const chips=list.map(([c,n,t])=>`<span class="${t<2?'end':''}" style="--c:${c}">${n} <b>${Math.ceil(t)}s</b></span>`);
  if(s.gas>.2) chips.push(`<span style="--c:#ff4030">PEŁNY GAZ · punkty ×${(1+GAS.score*s.gas).toFixed(1)}</span>`);
  for(const c of CURSES) if(s.curses?.includes(c.id)) chips.push(`<span style="--c:#9040c0">☠ ${c.name}</span>`);
  if(p.lives>0) chips.push(`<span style="--c:#d0b060">sianko ×${p.lives}</span>`);
  const html=chips.join(''); if(html!==buffKey){ buffKey=html; $('#buffs').innerHTML=html; }
  const g=$('#buffglow'); // najwyżej trzy kolory naraz, od zewnątrz do środka
  g.style.boxShadow=list.slice(0,3).map(([c],i)=>`inset 0 0 ${50+i*45}px ${12+i*16}px ${c}${['cc','88','66'][i]}`).join(',');
  g.style.opacity=list.length?(list.every(b=>b[2]<2)?'.45':'1'):'0';
}
const setW=(el:HTMLElement,k:number)=>el.style.width=Math.max(0,Math.min(1,k))*100+'%';
function hud(s:State,dt:number){
  const p=s.players.find(p=>p.id===session!.you); if(!p) return;
  if(bannerT>0&&(bannerT-=dt)<=0) $('#banner').classList.remove('show');
  if(introLevel!==s.level&&s.phase==='intro'){ introLevel=s.level; banner(LEVELS[s.level].name,LEVELS[s.level].story,4.5); if(s.mode==='campaign'&&!cheated&&s.level>save.level){ save.level=s.level; persist(save); } }
  const L=LEVELS[s.level]; audio.key=L.key; audio.bpm=L.bpm; audio.intensity=s.boss?2:1;
  $('#lvl').textContent=(s.rebirth?`☠${s.rebirth} `:'')+L.name+(session!.online?` · ${(session as NetSession).ping} ms`:'');
  $('#wave').textContent=s.phase==='boss'?'BOSS':s.mode==='campaign'?`FALA ${Math.max(1,s.wave)}/${WAVES_PER_LEVEL}`:`FALA ${Math.max(1,s.waveNum)}`;
  $('#killc').textContent=`Pokonane karpie: ${p.kills}${s.players.length>1?` (ekipa: ${s.totalKills})`:''}`;
  $('#score').textContent=p.score.toLocaleString('pl-PL'); $('#combo').textContent=p.combo>1?`COMBO ×${p.combo}`:''; $('#scalesc').textContent=`🐟 +${p.scales}`;
  $('#hpt').textContent=`${Math.ceil(p.hp)}/${p.maxHp}`; setW($('#hp'),p.hp/p.maxHp); $('.bar.hp').classList.toggle('low',p.hp<p.maxHp*.3); setW($('#nitro'),p.boost/p.boostMax); $('.bar.nitro').classList.toggle('ready',p.boost>=dashCost(p));
  // czerwony ekran poniżej 35% HP — im mniej życia, tym mocniej
  const hpK=p.hp/p.maxHp, low=p.alive&&hpK<.35&&s.phase!=='over', lh=$('#lowhp');
  lh.classList.toggle('on',low); lh.style.opacity=low?String(Math.min(1,.45+(.35-hpK)*2)):'0';
  if(low&&!paused&&(heartT-=dt)<=0){ heartT=.9; audio.play('heart'); }
  buffHud(s,p); trackMissions(s,p);
  if(s.gas>.5&&!gasOn){ gasOn=true; audio.play('gas'); toast('PEŁNY GAZ!'); } else if(s.gas<.2) gasOn=false;
  const w=WEAPONS[p.weapon], res=p.res[p.weapon];
  $('#wname').textContent=w.name;
  $('#ammo').innerHTML=p.reloadT>0?'<small>PRZEŁADOWANIE…</small>':`${p.frenzy>0?'∞':p.mag[p.weapon]} <small>/ ${isFinite(res)&&res>=0?res:'∞'}</small>`;
  $('#bombs').textContent=`💣 Bombki${isTouch?"":" (G)"}: ${p.bombs}`;
  $('#slots').innerHTML=p.weapons.map(i=>`<span class="${i===p.weapon?'sel':''}">${i+1}</span>`).join('');
  const bb=$('#bossbar'); bb.classList.toggle('hidden',!s.boss);
  if(s.boss){ $('#bossname').textContent=BOSSES[s.boss.type].name+` · faza ${s.boss.phase+1}/3`; setW($('#bossbar i'),s.boss.hp/s.boss.maxHp); }
  $('#players').innerHTML=s.players.length>1?s.players.map(q=>`<div>${esc(q.name)} ${q.alive?'':'💀'} <span style="float:right">${q.score}</span><div class="bar hp"><i style="width:${q.hp/q.maxHp*100}%"></i></div></div>`).join(''):'';
  const dn=$('#downed'); dn.classList.toggle('hidden',p.alive||s.phase==='over');
  if(!p.alive) dn.textContent=p.lives>0?'Leżysz… sianko pod obrusem zaraz cię postawi.':s.players.length<2?'Koniec jazdy…':`Leżysz! Kolega musi podjechać (${Math.round(p.revive*100)}%).`;
  // karty bonusów
  const perks=$('#perks'), key=p.offer.join(); perks.classList.toggle('hidden',!p.offer.length);
  if(key!==shownPerks){ shownPerks=key; const rare=isRare(p.offer);
    perks.innerHTML=key?`${rare?'<div class="rarehead">RZADKIE BOOSTY</div>':''}<div class="row">${p.offer.map((id,i)=>{ const k=ALL_PERKS.find(x=>x.id===id)!; return `<div class="card${rare?(k.minus?' minus':' gold'):''}" data-perk="${id}"><h3><kbd>${i+1}</kbd> ${k.name}</h3><p>${k.desc}</p>${k.minus?`<p class="bad">${k.minus}</p>`:''}${p.perks.includes(id)?`<p class="money">masz już ×${p.perks.filter(x=>x===id).length}</p>`:''}</div>`; }).join('')}</div>${rare?`<button data-perk="skip"><kbd>4</kbd> Pomiń i weź ${SKIP_SCALES} łusek</button>`:''}`:''; }
  // nicki, liczby obrażeń, strzałki do zagrożeń poza ekranem
  const lab=$('#labels');
  lab.querySelectorAll('.tag,.arrow').forEach(e=>e.remove());
  const add=(cls:string,x:number,y:number,text='',rot?:number)=>{ const d=document.createElement('div'); d.className=cls; d.textContent=text; d.style.left=x+'px'; d.style.top=y+'px'; if(rot!==undefined) d.style.transform=`rotate(${rot}rad)`; lab.appendChild(d); };
  if(s.players.length>1) for(const q of s.players){ const sc=view.project(q.x,q.y+3,q.z); if(!sc.behind) add('tag'+(q.alive?'':' down'),sc.x,sc.y,q.alive?q.name:`✚ ${q.name} ${Math.round(q.revive*100)}%`); }
  social.classList.toggle('hidden',!(session!.online&&s.players.length>1));
  const now=performance.now();
  for(const q of s.players){ const em=emotes.get(q.id); if(!em||em.until<now) continue; const sc=view.project(q.x,q.y+4,q.z); if(!sc.behind) add('tag emote',sc.x,sc.y,em.t); }
  marks=marks.filter(m=>m.until>now);
  for(const m of marks){
    const t=m.a?[...s.enemies,...s.vehicles,...(s.boss?[s.boss]:[])].find(o=>o.id===m.a):undefined;
    if(m.a&&!t){ m.until=0; continue; } // cel zniszczony
    const sc=view.project(t?.x??m.x,(t?1.6:m.y)+1,t?.z??m.z); if(sc.behind) continue;
    add('tag mark',Math.max(50,Math.min(innerWidth-50,sc.x)),Math.max(60,Math.min(innerHeight-60,sc.y)),`🎯 ${s.players.find(q=>q.id===m.p)?.name||''}`);
  }
  let arrows=0;
  for(const t of [...s.enemies,...s.vehicles]){ const sc=view.project(t.x,1.5,t.z); if(!sc.behind&&sc.x>0&&sc.x<innerWidth&&sc.y>0&&sc.y<innerHeight) continue; if(++arrows>10) break;
    const a=Math.atan2(-(t.x-p.x),t.z-p.z); const cx=innerWidth/2+Math.sin(a)*innerWidth*.34, cy=innerHeight/2-Math.cos(a)*innerHeight*.34; add('arrow'+('type' in t&&t.type==='zloty'?' gold':''),cx,cy,'',a); }
  floaters=floaters.filter(f=>{ f.t-=dt; f.y+=dt*2; const sc=view.project(f.x,f.y,f.z); f.el.style.left=sc.x+'px'; f.el.style.top=sc.y+'px'; f.el.style.opacity=String(Math.min(1,f.t*3)); if(f.t>0) return true; f.el.remove(); return false; });
}
$('#perks').addEventListener('click',e=>{ const c=(e.target as HTMLElement).closest('[data-perk]') as HTMLElement|null; if(c){ audio.play('buy'); session?.perk(c.dataset.perk!); } });

/* ---------- start gry i wejście z powiadomienia ---------- */
let pendingJoin=(new URLSearchParams(location.search).get('join')||'').toUpperCase().slice(0,4);
const linkFriend=(new URLSearchParams(location.search).get('friend')||'').trim();
if(/^[\p{L}\p{N} _-]{3,14}$/u.test(linkFriend)) try{ localStorage.setItem('carp.friend',linkFriend); }catch{}
if(pendingJoin||linkFriend) history.replaceState(null,'',location.pathname);
function joinRoom(code:string){
  if(session){ alertBox('Wyjdź z gry, żeby dołączyć do innego pokoju.'); return; }
  conn.open().then(()=>{ conn.hello(); conn.send({t:'join',code,loadout:myLoadout()}); }).catch(e=>{ netError=e.message; screen='multiplayer'; render(); });
}
function intro(){
  const flag=(k:string)=>{ try{ return localStorage.getItem(k); }catch{ return null; } };
  const after=()=>{ try{ localStorage.setItem('carp.comic','1'); }catch{} if(pendingJoin) joinRoom(pendingJoin); pendingJoin=''; takeFriendLink(); };
  if(flag('carp.nointro')) return after();
  runIntro(audio,{comic:!flag('carp.comic'),langs:LANGS,lang,setLang:pickLang},after);
}
navigator.serviceWorker?.addEventListener('message',e=>{ if(typeof e.data?.join==='string') joinRoom(e.data.join.slice(0,4)); });

/* ================= PĘTLA ================= */
let lastT=performance.now();
function frame(now:number){
  const dt=Math.min(.05,(now-lastT)/1000); lastT=now;
  try{
    if(!session){ audio.intensity=0; audio.key=45; view.showMenu(dt,save.bike,myLook(),screen==='garage'); pressed.clear(); }
    else if(cine){ view.renderCine(cine,dt); if(cine.index!==cineStep){ cineStep=cine.index; cine.hold(audio.voice('cutscenka-'+cineStep)); } if(cine.splash) audio.play('hit'); const t=cine.caption, el=$('#cine p'); if(el.textContent!==t) el.textContent=t; if(cine.done) finishCine(); pressed.clear(); }
    else if(inPhoto()&&lastState){ view.render(lastState,session.you,0,false); pressed.clear(); }
    else if((paused||cheating)&&!session.online&&!ended){ pressed.clear(); }
    else {
      const input=paused||ended?emptyInput():readInput(lastState);
      if(paused||ended) input.weapon=weapon; else tickTutorial(input,dt);
      if(ended) stopTutorial();
      const {state,events}=session.update(input,dt);
      if(state){
        lastState=state;
        onEvents(events,state); view.handleEvents(events,state);
        view.shakeScale=save.settings.shake?1:0;
        view.render(state,session.you,dt,input.fire); hud(state,dt);
        if(!ended&&(state.phase==='over'||state.phase==='win')){ ended=true; mouseDown=false; try{ localStorage.removeItem('carp.room'); }catch{} gotAch=finishRun(); if(state.phase==='win') startCine(); else setTimeout(()=>{ if(session&&ended){ audio.intensity=0; render(); } },1400); }
      }
    }
  }catch(err){ console.error(err); toast('Błąd gry: '+(err as Error).message); }
  requestAnimationFrame(frame);
}

try{
  view=new GameView($<HTMLCanvasElement>('#game'));
  view.setQuality(save.settings.quality); view.env.roadMode=save.settings.roadMode;
  startI18n(); render(); $('#loading').remove(); requestAnimationFrame(frame); account.start();
  intro();
  initTouch($('#game'),()=>audio.unlock(),()=>{ if(session&&!ended) togglePause(); });
  (window as any).__carp={ get state(){ return lastState; }, get session(){ return session; }, view, conn };
}catch(e){ console.error(e); $('#loading').innerHTML='<p>Nie udało się uruchomić grafiki 3D. Włącz WebGL / akcelerację sprzętową i odśwież stronę.</p>'; }
