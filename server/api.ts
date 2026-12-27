// HTTP API: konta, zapis postępu, dane publiczne i panel właściciela.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import type { Store, User } from './store';
import { dayKey } from '../shared/daily';

const kdf=promisify(scrypt) as (p:string,s:string,n:number)=>Promise<Buffer>;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const decode=(s:string)=>{ try{ return decodeURIComponent(s); }catch{ return s; } };
const ONLINE_MS=150_000;

export interface Live { rooms:()=>{code:string;players:string[];playing:boolean;isPublic:boolean}[]; }

export function makeApi(store:Store, live:Live){
  const active=new Map<string,{at:number;nick?:string}>(); // kto ma teraz otwartą grę
  const hits=new Map<string,{n:number;t:number}>();
  const limited=(key:string,max:number)=>{ const now=Date.now(); let h=hits.get(key); if(!h||now-h.t>600_000) hits.set(key,h={n:0,t:now}); return ++h.n>max; };
  setInterval(()=>{ const now=Date.now(); for(const [k,v] of active) if(now-v.at>ONLINE_MS) active.delete(k); for(const [k,v] of hits) if(now-v.t>600_000) hits.delete(k); },60_000).unref();
  let counters={visits:0,games:0,...store.kv.counters}, dirty=false;
  setInterval(()=>{ if(dirty){ dirty=false; store.setKV('counters',counters).catch(e=>console.error(e.message)); } },60_000).unref();

  const body=(req:IncomingMessage)=>new Promise<any>((res,rej)=>{ let s=''; req.on('data',c=>{ s+=c; if(s.length>60_000){ rej(new Error('Za duże dane')); req.destroy(); } }); req.on('end',()=>{ try{ const o=JSON.parse(s||'{}'); res(o&&typeof o==='object'?o:{}); }catch{ rej(new Error('Zły format')); } }); req.on('error',rej); });
  const userOf=(req:IncomingMessage):User|undefined=>{ const t=(req.headers.authorization||'').replace(/^Bearer /,''); if(!t) return; const h=sha(t); for(const u of store.users.values()) if(u.tokens.includes(h)&&!u.banned) return u; };
  const cleanSave=(s:any)=>s&&typeof s==='object'&&!Array.isArray(s)&&JSON.stringify(s).length<30_000?{...s,settings:undefined}:null;
  const takeGift=async(u:User)=>{ const g=u.gift||0; if(g){ u.gift=0; await store.saveUser(u); } return g; };
  const session=async(u:User)=>{ const token=randomBytes(24).toString('hex'); u.tokens=[...u.tokens,sha(token)].slice(-5); u.seen=Date.now(); await store.saveUser(u); return {token,nick:u.nick,save:u.save,rev:u.rev,gift:await takeGift(u)}; };
  const setPassword=async(u:User,pass:string)=>{ u.salt=randomBytes(16).toString('hex'); u.hash=(await kdf(pass,u.salt,32)).toString('hex'); u.tokens=[]; };
  const isOwner=(req:IncomingMessage)=>{ const set=process.env.OWNER_PASSWORD; if(!set) return false; return timingSafeEqual(Buffer.from(sha(decode(String(req.headers['x-owner-key']||'')))),Buffer.from(sha(set))); };
  const cleanLinks=(l:any)=>(Array.isArray(l)?l:[]).slice(0,12).map((x:any)=>({label:String(x?.label||'').trim().slice(0,30),url:String(x?.url||'').trim().slice(0,200)})).filter(x=>x.label&&/^https?:\/\/[^\s"'<>]+$/i.test(x.url));

  interface Daily { day:string; list:{key:string;name:string;score:number;kills:number;wave:number}[]; last?:{name:string;score:number}[]; }
  const daily=():Daily=>{ const day=dayKey(), d:Daily|undefined=store.kv.daily; if(d?.day===day) return d; return {day,list:[],last:d?.list.slice(0,3).map(({name,score})=>({name,score}))}; };
  const publicDaily=(d:Daily)=>({day:d.day,list:d.list.slice(0,20).map(({key,...x})=>x),last:d.last||[]});

  async function route(req:IncomingMessage,url:string):Promise<[number,unknown]>{
    const ip=String(req.headers['cf-connecting-ip']||req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
    if(url==='/api/public') return [200,{links:store.kv.links||[],news:store.kv.news||''}];
    if(url==='/api/daily'&&req.method==='GET') return [200,publicDaily(daily())];
    if(url==='/api/me'){ const u=userOf(req); return u?[200,{nick:u.nick,save:u.save,rev:u.rev,gift:await takeGift(u)}]:[401,{error:'Zaloguj się ponownie.'}]; }
    if(url.startsWith('/api/owner/')){
      if(!process.env.OWNER_PASSWORD) return [404,{error:'Panel wyłączony: ustaw zmienną OWNER_PASSWORD na serwerze.'}];
      if((hits.get('owner:'+ip)?.n||0)>10) return [429,{error:'Za dużo prób. Poczekaj 10 minut.'}];
      if(!isOwner(req)){ limited('owner:'+ip,10); return [401,{error:'Złe hasło.'}]; }
      if(url==='/api/owner/overview'){
        const now=Date.now(), list=[...store.users.values()];
        return [200,{db:store.kind, accounts:list.length, online:active.size, onlineNames:[...active.values()].map(a=>a.nick||'gość'), day:list.filter(u=>now-u.seen<864e5).length, week:list.filter(u=>now-u.seen<7*864e5).length,
          ...counters, rooms:live.rooms(), links:store.kv.links||[], news:store.kv.news||'', scores:(store.kv.scores||[]).slice(0,50),
          users:list.sort((a,b)=>b.seen-a.seen).slice(0,500).map(u=>({key:u.key,nick:u.nick,created:u.created,seen:u.seen,banned:!!u.banned,scales:Math.max(0,(u.save?.scales||0)+(u.gift||0)),kills:u.save?.stats?.kills||0,games:u.save?.stats?.games||0}))}];
      }
      if(req.method!=='POST') return [405,{error:'POST'}];
      const b=await body(req), u=store.users.get(String(b.key||''));
      switch(b.do){
        case 'links': await store.setKV('links',cleanLinks(b.links)); break;
        case 'news': await store.setKV('news',String(b.news||'').slice(0,200)); break;
        case 'clearScores': await store.setKV('scores',[]); await store.setKV('daily',{day:dayKey(),list:[]}); break;
        case 'delScore': await store.setKV('scores',(store.kv.scores||[]).filter((_:unknown,i:number)=>i!==b.index)); break;
        case 'delete': if(u) await store.deleteUser(u.key); break;
        case 'ban': if(u){ u.banned=!u.banned; if(u.banned) u.tokens=[]; await store.saveUser(u); } break;
        case 'password': if(!u||String(b.password||'').length<6) return [400,{error:'Hasło: minimum 6 znaków.'}]; await setPassword(u,String(b.password)); await store.saveUser(u); break;
        case 'scales': if(u){ u.gift=(u.gift||0)+Math.max(-1e6,Math.min(1e6,Math.floor(Number(b.amount)||0))); await store.saveUser(u); } break;
        default: return [400,{error:'Nieznana akcja'}];
      }
      return [200,{ok:true}];
    }
    if(req.method!=='POST') return [404,{error:'Nie ma'}];
    const b=await body(req);
    if(url==='/api/event'){
      if(limited('ev:'+ip,600)) return [429,{}];
      const u=userOf(req); const cid=u?.key||'g:'+String(b.cid||ip).slice(0,40);
      if(u) active.delete('g:'+String(b.cid||ip).slice(0,40));
      if(active.size<5000) active.set(cid,{at:Date.now(),nick:u?.nick});
      if(u&&Date.now()-u.seen>600_000){ u.seen=Date.now(); await store.saveUser(u); } // rzadko, żeby nie budzić bazy
      if(b.type==='visit'){ counters.visits++; dirty=true; } if(b.type==='game'){ counters.games++; dirty=true; }
      return [200,{ok:true}];
    }
    if(url==='/api/register'){
      const nick=String(b.nick||'').trim(), pass=String(b.password||''), key=nick.toLocaleLowerCase('pl');
      if(!/^[\p{L}\p{N} _-]{3,14}$/u.test(nick)) return [400,{error:'Nick: 3–14 liter, cyfr, spacji, _ lub -.'}];
      if(pass.length<6||pass.length>100) return [400,{error:'Hasło: od 6 do 100 znaków.'}];
      if(store.users.has(key)) return [409,{error:'Ten nick jest zajęty.'}];
      if(limited('reg:'+ip,8)||store.users.size>=20000) return [429,{error:'Za dużo rejestracji. Spróbuj później.'}];
      const u:User={key,nick,salt:'',hash:'',tokens:[],created:Date.now(),seen:Date.now(),save:cleanSave(b.save),rev:1};
      store.users.set(key,u); await setPassword(u,pass); return [200,await session(u)];
    }
    if(url==='/api/login'){
      const key=String(b.nick||'').trim().toLocaleLowerCase('pl'), u=store.users.get(key);
      if(limited('login:'+ip,30)||limited('nick:'+key,15)) return [429,{error:'Za dużo prób. Poczekaj 10 minut.'}];
      const h=await kdf(String(b.password||'').slice(0,100),u?.salt||'x',32);
      if(!u||!u.hash||!timingSafeEqual(h,Buffer.from(u.hash,'hex'))) return [401,{error:'Zły nick lub hasło.'}];
      if(u.banned) return [403,{error:'Konto zablokowane.'}];
      return [200,await session(u)];
    }
    const u=userOf(req); if(!u) return [401,{error:'Zaloguj się ponownie.'}];
    if(url==='/api/logout'){ const h=sha((req.headers.authorization||'').replace(/^Bearer /,'')); u.tokens=u.tokens.filter(t=>t!==h); await store.saveUser(u); return [200,{ok:true}]; }
    if(url==='/api/daily'){
      const d=daily(), n=(v:unknown,max:number)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
      if(b.day!==d.day) return [409,{error:'To wyzwanie już się skończyło.'}];
      const e={key:u.key,name:u.nick,score:n(b.score,5e7),kills:n(b.kills,1e5),wave:n(b.wave,999)}, i=d.list.findIndex(x=>x.key===u.key);
      if(e.score>0&&(i<0||d.list[i].score<e.score)){ if(i>=0) d.list.splice(i,1); d.list.push(e); d.list.sort((x,y)=>y.score-x.score); d.list=d.list.slice(0,100); await store.setKV('daily',d); }
      return [200,publicDaily(d)];
    }
    if(url==='/api/save'){
      const did=String(b.did||'').slice(0,40);
      // konflikt tylko, gdy od naszej ostatniej wersji pisało inne urządzenie
      if(b.rev!==u.rev&&(!did||u.did!==did)) return [409,{save:u.save,rev:u.rev}];
      const s=cleanSave(b.save); if(!s) return [400,{error:'Zły zapis'}];
      u.save=s; u.rev++; u.did=did; u.seen=Date.now(); await store.saveUser(u); return [200,{rev:u.rev,gift:await takeGift(u)}];
    }
    return [404,{error:'Nie ma'}];
  }
  return async(req:IncomingMessage,res:ServerResponse,url:string)=>{
    let out:[number,unknown];
    try{ out=await route(req,url); }catch(e){ console.error('API',url,(e as Error).message); out=[500,{error:'Błąd serwera. Spróbuj za chwilę.'}]; }
    res.writeHead(out[0],{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(out[1]));
  };
}
