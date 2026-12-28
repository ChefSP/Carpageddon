import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { LEVELS, BIKES, PAINTS, WEAPONS, TONES, EMOTES, cleanCurses } from '../shared/data';
import { createWorld, addPlayer, setRebirth, setCurses, type World } from '../shared/sim/core';
import type { Player } from '../shared/types';
import { step, choosePerk } from '../shared/sim/step';
import { emptyInput, type C2S, type S2C, type Input, type Loadout, type Mode, type Score, type Ev } from '../shared/types';
import { packState } from '../shared/pack';
import { openStore } from './store';
import { randomBytes } from 'node:crypto';
import { HATS, SKINS } from '../shared/data';
import { makeApi } from './api';

const PORT=+(process.env.PORT||3000);
const HERE=path.dirname(fileURLToPath(import.meta.url));
const PUBLIC=path.resolve(HERE, process.env.PUBLIC_DIR||'../dist/public');
const DATA=path.resolve(process.env.DATA_DIR||path.join(HERE,'../data'));
const MAX_PLAYERS=4, TICK=60, SNAP_EVERY=3;

/* ---------- baza ---------- */
const store=await openStore(DATA).catch(e=>{ console.error('Nie można otworzyć bazy (sprawdź DATABASE_URL):',e.message); process.exit(1); });
let scores:Score[]=store.kv.scores||[];
/* ---------- pokoje ---------- */
interface Client { ws:WebSocket; id:number; room?:Room; loadout:Loadout; ready:boolean; input:Input; key:string; user?:string; marks:number; latch:{jump:boolean;bomb:boolean;reload:boolean;horn:boolean;boost:boolean}; msgs:number; }
interface Room { code:string; isPublic:boolean; mode:Mode; level:number; curses:string[]; clients:Client[]; world?:World; events:Ev[]; tick:number; recorded:boolean; away:Map<string,Away>; }
// gracz, któremu zerwało internet: jego motocykl czeka na niego przez 3 minuty
interface Away { player?:Player; id:number; host:boolean; until:number; }
const AWAY_MS=180_000;
const rooms=new Map<string,Room>();
let nextId=1;

const send=(c:Client,m:S2C)=>{ if(c.ws.readyState===WebSocket.OPEN && c.ws.bufferedAmount<1_000_000) c.ws.send(JSON.stringify(m)); };
const num=(v:unknown,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
const cleanMode=(m:unknown):Mode=>m==='endless'||m==='bossrush'?m:'campaign';
const cleanLevel=(l:unknown)=>Math.max(0,Math.min(LEVELS.length-1,Math.floor(num(l))));
function cleanLoadout(l:any):Loadout{
  const up:Record<string,number>={}; for(const [k,v] of Object.entries(l?.upgrades||{})) if(k.length<12) up[k]=Math.max(0,Math.min(5,Math.floor(num(v))));
  return { name:String(l?.name||'Gracz').replace(/[<>&"']/g,'').trim().slice(0,14)||'Gracz', bike:Math.max(0,Math.min(BIKES.length-1,num(l?.bike)|0)), color:PAINTS.includes(l?.color)||SKINS.some(k=>k.color===l?.color)?l.color:PAINTS[0], hat:HATS.some(h=>h.id===l?.hat)?l.hat:'auto', upgrades:up,
    rebirth:Math.max(0,Math.min(10,num(l?.rebirth)|0)),
    suit:PAINTS.includes(l?.suit)?l.suit:-1, helm:PAINTS.includes(l?.helm)?l.helm:-1, tone:TONES.includes(l?.tone)?l.tone:TONES[0],
    weapons:Array.isArray(l?.weapons)?l.weapons.filter((i:unknown)=>Number.isInteger(i)&&(i as number)>=0&&(i as number)<WEAPONS.length):[0,1] };
}
function makeCode(){ const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c=''; do{ c=Array.from({length:4},()=>A[Math.floor(Math.random()*A.length)]).join(''); }while(rooms.has(c)); return c; }
function lobby(r:Room){ for(const c of r.clients) send(c,{t:'lobby',code:r.code,isPublic:r.isPublic,mode:r.mode,level:r.level,curses:r.curses,players:r.clients.map((q,i)=>({id:q.id,name:q.loadout.name,color:q.loadout.color,ready:q.ready,host:i===0}))}); }
/** dropped = zerwane połączenie (można wrócić), inaczej gracz sam wyszedł. */
function leave(c:Client,dropped=false){
  const r=c.room; if(!r) return; c.room=undefined;
  const host=r.clients[0]===c;
  r.clients=r.clients.filter(q=>q!==c);
  if(dropped) r.away.set(c.key,{player:r.world?.s.players.find(p=>p.id===c.id),id:c.id,host,until:Date.now()+AWAY_MS});
  if(r.world) r.world.s.players=r.world.s.players.filter(p=>p.id!==c.id);
  if(!r.clients.length&&!r.away.size) rooms.delete(r.code); else lobby(r);
}
function rejoin(c:Client,code:string,key:string){
  const r=rooms.get(code); if(!r) return send(c,{t:'error',msg:'Tego pokoju już nie ma.'});
  const old=r.clients.find(q=>q.key===key&&q!==c); if(old){ leave(old,true); old.ws.terminate(); } // serwer jeszcze nie zauważył zerwania
  const a=r.away.get(key);
  if(!a||r.clients.length>=MAX_PLAYERS) return join(c,r);
  leave(c); r.away.delete(key); c.id=a.id; c.key=key; c.room=r; c.ready=false;
  if(a.host) r.clients.unshift(c); else r.clients.push(c);
  const back=!!(r.world&&a.player);
  send(c,{t:'joined',code:r.code,you:c.id}); send(c,{t:'session',code:r.code,key,restored:back});
  if(r.world){
    if(a.player){ a.player.inv=3; r.world.s.players.push(a.player); } else addPlayer(r.world,c.id,loadoutOf(c));
    send(c,{t:'start'});
  }
  lobby(r);
}
function join(c:Client,r:Room){
  if(r.clients.length>=MAX_PLAYERS) return send(c,{t:'error',msg:'Pokój jest pełny.'});
  leave(c); c.room=r; c.ready=false; r.clients.push(c);
  send(c,{t:'joined',code:r.code,you:c.id}); send(c,{t:'session',code:r.code,key:c.key,restored:false});
  if(r.world){ // dołączenie w trakcie gry
    addPlayer(r.world,c.id,loadoutOf(c)); send(c,{t:'start'});
  }
  lobby(r);
}
function createRoom(c:Client,isPublic:boolean,mode:Mode,level:number){
  if(rooms.size>=200) return send(c,{t:'error',msg:'Serwer jest pełny.'});
  const r:Room={code:makeCode(),isPublic,mode,level,curses:[],clients:[],events:[],tick:0,recorded:false,away:new Map()};
  rooms.set(r.code,r); join(c,r);
}
function startGame(r:Room){
  r.world=createWorld(r.mode, r.mode==='campaign'?r.level:0); r.tick=0; r.recorded=false; r.events=[];
  for(const a of r.away.values()) a.player=undefined;
  setRebirth(r.world,r.clients[0]?.loadout.rebirth||0); setCurses(r.world,r.curses);
  for(const c of r.clients){ c.input=emptyInput(); addPlayer(r.world,c.id,loadoutOf(c)); send(c,{t:'start'}); }
}
function finish(r:Room){
  const w=r.world!; r.recorded=true;
  scores=[...(store.kv.scores||[])]; // właściciel mógł coś usunąć z panelu
  const all=[...w.s.players,...[...r.away.values()].flatMap(a=>a.player?[a.player]:[])];
  for(const p of all) if(p.score>0) scores.push({name:p.name,score:p.score,kills:p.kills,wave:w.s.waveNum,mode:r.mode,players:w.s.players.length,rebirth:w.rebirth,date:new Date().toISOString().slice(0,10)});
  scores.sort((a,b)=>b.score-a.score); scores=scores.slice(0,100); store.setKV('scores',scores).catch(e=>console.error('Ranking:',e.message));
}

function handle(c:Client,m:C2S){
  switch(m.t){
    case 'create': c.loadout=cleanLoadout(m.loadout); createRoom(c,!!m.isPublic,cleanMode(m.mode),cleanLevel(m.level)); break;
    case 'join': { c.loadout=cleanLoadout(m.loadout); const r=rooms.get(String(m.code).toUpperCase().trim()); if(!r) send(c,{t:'error',msg:'Nie ma pokoju o takim kodzie.'}); else join(c,r); break; }
    case 'quick': { c.loadout=cleanLoadout(m.loadout); const r=[...rooms.values()].find(r=>r.isPublic&&r.clients.length&&r.clients.length<MAX_PLAYERS); if(r) join(c,r); else createRoom(c,true,'campaign',0); break; }
    case 'list': send(c,{t:'rooms',rooms:[...rooms.values()].filter(r=>r.isPublic&&r.clients.length&&r.clients.length<MAX_PLAYERS).slice(0,30).map(r=>({code:r.code,name:r.clients[0]?.loadout.name||'?',players:r.clients.length,max:MAX_PLAYERS,mode:r.mode,level:r.level,started:!!r.world}))}); break;
    case 'scores': send(c,{t:'scores',scores:(store.kv.scores||[]).slice(0,30)}); break;
    case 'ready': if(c.room&&!c.room.world){ c.ready=!!m.ready; lobby(c.room); } break;
    case 'settings': if(c.room&&!c.room.world&&c.room.clients[0]===c){ c.room.mode=cleanMode(m.mode); c.room.level=cleanLevel(m.level); if(m.curses) c.room.curses=cleanCurses(m.curses); lobby(c.room); } break;
    case 'start': { const r=c.room; if(!r||r.clients[0]!==c) break;
      if(r.world && !['over','win'].includes(r.world.s.phase)) break;
      if(!r.world && r.clients.some((q,i)=>i>0&&!q.ready)) return send(c,{t:'error',msg:'Nie wszyscy są gotowi.'});
      startGame(r); break; }
    case 'leave': leave(c); break;
    case 'rejoin': c.loadout=cleanLoadout(m.loadout); rejoin(c,String(m.code).toUpperCase().trim(),String(m.key).slice(0,40)); break;
    case 'input': { const i=m.input||emptyInput();
      c.input={seq:num(i.seq),sx:Math.max(-1,Math.min(1,num(i.sx))),sz:Math.max(-1,Math.min(1,num(i.sz))),boost:!!i.boost,jump:!!i.jump,fire:!!i.fire,reload:!!i.reload,bomb:!!i.bomb,horn:!!i.horn,weapon:num(i.weapon)|0,ax:num(i.ax),ay:num(i.ay,1.2),az:num(i.az,20)};
      // krótkie naciśnięcia nie mogą zginąć między tickami
      for(const k of ['jump','bomb','reload','horn','boost'] as const) if(c.input[k]) c.latch[k]=true;
      break; }
    case 'perk': if(c.room?.world) choosePerk(c.room.world,c.id,String(m.id)); break;
    case 'ping': send(c,{t:'pong',at:num(m.at)}); break;
    case 'auth': c.user=api.userByToken(String(m.token).slice(0,100))?.key; break;
    case 'emote': case 'mark': { const r=c.room, w=r?.world; if(!r||!w||Date.now()-c.marks<700) break; c.marks=Date.now();
      if(m.t==='emote'){ const id=num(m.id,-1)|0; if(EMOTES[id]) r.events.push({k:'emote',p:c.id,a:id}); break; }
      const x=num(m.x), y=num(m.y), z=num(m.z); if(Math.abs(x)>60||Math.abs(z)>90) break;
      // pinezka przykleja się do najbliższego wroga w pobliżu
      let best=0, bd=4.5; for(const t of [...w.s.enemies,...w.s.vehicles,...(w.s.boss?[w.s.boss]:[])]){ const d=Math.hypot(t.x-x,t.z-z); if(d<bd){ bd=d; best=t.id; } }
      r.events.push({k:'mark',p:c.id,x,y,z,a:best}); break; }
  }
}

/* ---------- pętla gry (autorytatywna) ---------- */
let last=process.hrtime.bigint(), acc=0;
setInterval(()=>{
  const now=process.hrtime.bigint(); acc=Math.min(.25,acc+Number(now-last)/1e9); last=now;
  while(acc>=1/TICK){
    acc-=1/TICK;
    for(const r of rooms.values()){
      const w=r.world; if(!w||!r.clients.length) continue; // pusty pokój stoi w miejscu
      try{
        const inputs=new Map<number,Input>();
        for(const c of r.clients){ const i={...c.input}; for(const k of ['jump','bomb','reload','horn','boost'] as const){ i[k]=i[k]||c.latch[k]; c.latch[k]=false; } inputs.set(c.id,i); }
        step(w,inputs,1/TICK);
        r.events.push(...w.events); w.events.length=0;
        if(!r.recorded && (w.s.phase==='over'||w.s.phase==='win')) finish(r);
        if(++r.tick%SNAP_EVERY===0){
          const state=packState(w.s); const events=r.events.splice(0);
          for(const c of r.clients) send(c,{t:'snap',state,events,ack:c.input.seq});
        }
      }catch(e){ console.error('Błąd pokoju',r.code,e); for(const c of r.clients){ send(c,{t:'error',msg:'Błąd serwera — pokój zamknięty.'}); c.room=undefined; } rooms.delete(r.code); }
    }
  }
},1000/TICK/2);

setInterval(()=>{ const now=Date.now(); for(const r of rooms.values()){ for(const [k,a] of r.away) if(a.until<now) r.away.delete(k); if(!r.clients.length&&!r.away.size) rooms.delete(r.code); } },10_000);

/* ---------- HTTP + WebSocket ---------- */
const MIME:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
const loadoutOf=(c:Client):Loadout=>({...c.loadout,champ:!!c.user&&c.user===api.championKey()});
const api=makeApi(store,{
  roomOf:(key:string)=>{ for(const r of rooms.values()) if(r.clients.some(c=>c.user===key)) return {code:r.code,playing:!!r.world,full:r.clients.length>=MAX_PLAYERS}; return null; },
  closeRoom:(code:string)=>{ const r=rooms.get(code); if(!r) return; for(const c of r.clients){ send(c,{t:'error',msg:'Właściciel zamknął ten pokój.'}); send(c,{t:'closed'}); c.room=undefined; } rooms.delete(code); },
  rooms:()=>[...rooms.values()].map(r=>({code:r.code,players:r.clients.map(c=>c.loadout.name),playing:!!r.world,isPublic:r.isPublic})) });
const server=http.createServer(async(req,res)=>{
  try{
    if(req.url==='/healthz'){ res.writeHead(200); res.end('ok'); return; }
    let url=decodeURIComponent((req.url||'/').split('?')[0]); if(url.startsWith('/api/')) return void api(req,res,url);
    if(url==='/') url='/index.html';
    if(url==='/owner') url='/owner.html';
    const file=path.join(PUBLIC,path.normalize(url));
    if(!file.startsWith(PUBLIC+path.sep)) throw new Error('403');
    const body=await readFile(file);
    res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'}); res.end(body);
  }catch{ res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}); res.end('Nie znaleziono. Czy zbudowałeś klienta (npm run build)?'); }
});
const wss=new WebSocketServer({server,maxPayload:16*1024});
wss.on('connection',ws=>{
  const c:Client={ws,id:nextId++,loadout:cleanLoadout({}),ready:false,marks:0,input:emptyInput(),key:randomBytes(12).toString('hex'),latch:{jump:false,bomb:false,reload:false,horn:false,boost:false},msgs:0};
  ws.on('message',raw=>{ if(++c.msgs>200) return; try{ const m=JSON.parse(String(raw)); if(m&&typeof m.t==='string') handle(c,m); }catch(e){ console.warn('Zła wiadomość',(e as Error).message); } });
  const limiter=setInterval(()=>c.msgs=0,1000);
  ws.on('close',()=>{ clearInterval(limiter); leave(c,true); });
  ws.on('error',()=>{});
  let alive=true; ws.on('pong',()=>alive=true);
  const beat=setInterval(()=>{ if(!alive) return ws.terminate(); alive=false; ws.ping(); },30000);
  ws.on('close',()=>clearInterval(beat));
});
server.listen(PORT,'0.0.0.0',()=>console.log(`Baza: ${store.kind}, kont: ${store.users.size}\n\n🐟 CARPAGEDDON działa: http://localhost:${PORT}\n   Znajomi w tej samej sieci: http://<twój-adres-IP>:${PORT}\n`));
