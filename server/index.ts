import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { LEVELS, BIKES, PAINTS, WEAPONS } from '../shared/data';
import { createWorld, addPlayer, setRebirth, type World } from '../shared/sim/core';
import { step, choosePerk } from '../shared/sim/step';
import { emptyInput, type C2S, type S2C, type Input, type Loadout, type Mode, type Score, type Ev } from '../shared/types';
import { packState } from '../shared/pack';
import { openStore } from './store';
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
interface Client { ws:WebSocket; id:number; room?:Room; loadout:Loadout; ready:boolean; input:Input; latch:{jump:boolean;bomb:boolean;reload:boolean;horn:boolean;boost:boolean}; msgs:number; }
interface Room { code:string; isPublic:boolean; mode:Mode; level:number; clients:Client[]; world?:World; events:Ev[]; tick:number; recorded:boolean; }
const rooms=new Map<string,Room>();
let nextId=1;

const send=(c:Client,m:S2C)=>{ if(c.ws.readyState===WebSocket.OPEN && c.ws.bufferedAmount<1_000_000) c.ws.send(JSON.stringify(m)); };
const num=(v:unknown,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
const cleanMode=(m:unknown):Mode=>m==='endless'||m==='bossrush'?m:'campaign';
const cleanLevel=(l:unknown)=>Math.max(0,Math.min(LEVELS.length-1,Math.floor(num(l))));
function cleanLoadout(l:any):Loadout{
  const up:Record<string,number>={}; for(const [k,v] of Object.entries(l?.upgrades||{})) if(k.length<12) up[k]=Math.max(0,Math.min(5,Math.floor(num(v))));
  return { name:String(l?.name||'Gracz').replace(/[<>&"']/g,'').trim().slice(0,14)||'Gracz', bike:Math.max(0,Math.min(BIKES.length-1,num(l?.bike)|0)), color:PAINTS.includes(l?.color)?l.color:PAINTS[0], upgrades:up,
    rebirth:Math.max(0,Math.min(10,num(l?.rebirth)|0)),
    weapons:Array.isArray(l?.weapons)?l.weapons.filter((i:unknown)=>Number.isInteger(i)&&(i as number)>=0&&(i as number)<WEAPONS.length):[0,1] };
}
function makeCode(){ const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c=''; do{ c=Array.from({length:4},()=>A[Math.floor(Math.random()*A.length)]).join(''); }while(rooms.has(c)); return c; }
function lobby(r:Room){ for(const c of r.clients) send(c,{t:'lobby',code:r.code,isPublic:r.isPublic,mode:r.mode,level:r.level,players:r.clients.map((q,i)=>({id:q.id,name:q.loadout.name,color:q.loadout.color,ready:q.ready,host:i===0}))}); }
function leave(c:Client){
  const r=c.room; if(!r) return; c.room=undefined;
  r.clients=r.clients.filter(q=>q!==c);
  if(r.world) r.world.s.players=r.world.s.players.filter(p=>p.id!==c.id);
  if(!r.clients.length) rooms.delete(r.code); else lobby(r);
}
function join(c:Client,r:Room){
  if(r.clients.length>=MAX_PLAYERS) return send(c,{t:'error',msg:'Pokój jest pełny.'});
  leave(c); c.room=r; c.ready=false; r.clients.push(c);
  send(c,{t:'joined',code:r.code,you:c.id});
  if(r.world){ // dołączenie w trakcie gry
    addPlayer(r.world,c.id,c.loadout); send(c,{t:'start'});
  }
  lobby(r);
}
function createRoom(c:Client,isPublic:boolean,mode:Mode,level:number){
  if(rooms.size>=200) return send(c,{t:'error',msg:'Serwer jest pełny.'});
  const r:Room={code:makeCode(),isPublic,mode,level,clients:[],events:[],tick:0,recorded:false};
  rooms.set(r.code,r); join(c,r);
}
function startGame(r:Room){
  r.world=createWorld(r.mode, r.mode==='campaign'?r.level:0); r.tick=0; r.recorded=false; r.events=[];
  setRebirth(r.world,r.clients[0]?.loadout.rebirth||0);
  for(const c of r.clients){ c.input=emptyInput(); addPlayer(r.world,c.id,c.loadout); send(c,{t:'start'}); }
}
function finish(r:Room){
  const w=r.world!; r.recorded=true;
  scores=[...(store.kv.scores||[])]; // właściciel mógł coś usunąć z panelu
  for(const p of w.s.players) if(p.score>0) scores.push({name:p.name,score:p.score,kills:p.kills,wave:w.s.waveNum,mode:r.mode,players:w.s.players.length,rebirth:w.rebirth,date:new Date().toISOString().slice(0,10)});
  scores.sort((a,b)=>b.score-a.score); scores=scores.slice(0,100); store.setKV('scores',scores).catch(e=>console.error('Ranking:',e.message));
}

function handle(c:Client,m:C2S){
  switch(m.t){
    case 'create': c.loadout=cleanLoadout(m.loadout); createRoom(c,!!m.isPublic,cleanMode(m.mode),cleanLevel(m.level)); break;
    case 'join': { c.loadout=cleanLoadout(m.loadout); const r=rooms.get(String(m.code).toUpperCase().trim()); if(!r) send(c,{t:'error',msg:'Nie ma pokoju o takim kodzie.'}); else join(c,r); break; }
    case 'quick': { c.loadout=cleanLoadout(m.loadout); const r=[...rooms.values()].find(r=>r.isPublic&&r.clients.length<MAX_PLAYERS); if(r) join(c,r); else createRoom(c,true,'campaign',0); break; }
    case 'list': send(c,{t:'rooms',rooms:[...rooms.values()].filter(r=>r.isPublic&&r.clients.length<MAX_PLAYERS).slice(0,30).map(r=>({code:r.code,name:r.clients[0]?.loadout.name||'?',players:r.clients.length,max:MAX_PLAYERS,mode:r.mode,level:r.level,started:!!r.world}))}); break;
    case 'scores': send(c,{t:'scores',scores:(store.kv.scores||[]).slice(0,30)}); break;
    case 'ready': if(c.room&&!c.room.world){ c.ready=!!m.ready; lobby(c.room); } break;
    case 'settings': if(c.room&&!c.room.world&&c.room.clients[0]===c){ c.room.mode=cleanMode(m.mode); c.room.level=cleanLevel(m.level); lobby(c.room); } break;
    case 'start': { const r=c.room; if(!r||r.clients[0]!==c) break;
      if(r.world && !['over','win'].includes(r.world.s.phase)) break;
      if(!r.world && r.clients.some((q,i)=>i>0&&!q.ready)) return send(c,{t:'error',msg:'Nie wszyscy są gotowi.'});
      startGame(r); break; }
    case 'leave': leave(c); break;
    case 'input': { const i=m.input||emptyInput();
      c.input={seq:num(i.seq),sx:Math.max(-1,Math.min(1,num(i.sx))),sz:Math.max(-1,Math.min(1,num(i.sz))),boost:!!i.boost,jump:!!i.jump,fire:!!i.fire,reload:!!i.reload,bomb:!!i.bomb,horn:!!i.horn,weapon:num(i.weapon)|0,ax:num(i.ax),ay:num(i.ay,1.2),az:num(i.az,20)};
      // krótkie naciśnięcia nie mogą zginąć między tickami
      for(const k of ['jump','bomb','reload','horn','boost'] as const) if(c.input[k]) c.latch[k]=true;
      break; }
    case 'perk': if(c.room?.world) choosePerk(c.room.world,c.id,String(m.id)); break;
    case 'ping': send(c,{t:'pong',at:num(m.at)}); break;
  }
}

/* ---------- pętla gry (autorytatywna) ---------- */
let last=process.hrtime.bigint(), acc=0;
setInterval(()=>{
  const now=process.hrtime.bigint(); acc=Math.min(.25,acc+Number(now-last)/1e9); last=now;
  while(acc>=1/TICK){
    acc-=1/TICK;
    for(const r of rooms.values()){
      const w=r.world; if(!w) continue;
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

/* ---------- HTTP + WebSocket ---------- */
const MIME:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
const api=makeApi(store,{ rooms:()=>[...rooms.values()].map(r=>({code:r.code,players:r.clients.map(c=>c.loadout.name),playing:!!r.world,isPublic:r.isPublic})) });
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
  const c:Client={ws,id:nextId++,loadout:cleanLoadout({}),ready:false,input:emptyInput(),latch:{jump:false,bomb:false,reload:false,horn:false,boost:false},msgs:0};
  ws.on('message',raw=>{ if(++c.msgs>200) return; try{ const m=JSON.parse(String(raw)); if(m&&typeof m.t==='string') handle(c,m); }catch(e){ console.warn('Zła wiadomość',(e as Error).message); } });
  const limiter=setInterval(()=>c.msgs=0,1000);
  ws.on('close',()=>{ clearInterval(limiter); leave(c); });
  ws.on('error',()=>{});
  let alive=true; ws.on('pong',()=>alive=true);
  const beat=setInterval(()=>{ if(!alive) return ws.terminate(); alive=false; ws.ping(); },30000);
  ws.on('close',()=>clearInterval(beat));
});
server.listen(PORT,'0.0.0.0',()=>console.log(`Baza: ${store.kind}, kont: ${store.users.size}\n\n🐟 CARPAGEDDON działa: http://localhost:${PORT}\n   Znajomi w tej samej sieci: http://<twój-adres-IP>:${PORT}\n`));
