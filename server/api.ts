import webpush from 'web-push';
import { translator } from '../shared/i18n';
import en from '../shared/lang/en.json';
import de from '../shared/lang/de.json';
import uk from '../shared/lang/uk.json';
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

export interface Live { rooms:()=>{code:string;players:string[];playing:boolean;isPublic:boolean}[]; roomOf:(userKey:string)=>{code:string;playing:boolean;full:boolean}|null; closeRoom:(code:string)=>void; }
const CHAMP_REWARD=500;
// tylko prawdziwe usługi powiadomień — serwer nie może wysyłać żądań pod dowolny adres z przeglądarki
const PUSH_HOSTS=/(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
const TR:Record<string,(s:string)=>string>={en:translator(en),de:translator(de),uk:translator(uk)};

export function makeApi(store:Store, live:Live){
  const active=new Map<string,{at:number;nick?:string}>(); // kto ma teraz otwartą grę
  const hits=new Map<string,{n:number;t:number}>();
  const limited=(key:string,max:number)=>{ const now=Date.now(); let h=hits.get(key); if(!h||now-h.t>600_000) hits.set(key,h={n:0,t:now}); return ++h.n>max; };
  setInterval(()=>{ const now=Date.now(); for(const [k,v] of active) if(now-v.at>ONLINE_MS) active.delete(k); for(const [k,v] of hits) if(now-v.t>600_000) hits.delete(k); },60_000).unref();
  let counters={visits:0,games:0,...store.kv.counters}, dirty=false;
  setInterval(()=>{ if(dirty){ dirty=false; store.setKV('counters',counters).catch(e=>console.error(e.message)); store.setKV('days',days).catch(e=>console.error(e.message)); } },60_000).unref();

  const days:Record<string,{visits:number;games:number;reg:number}>=store.kv.days||{};
  const count=(k:'visits'|'games'|'reg')=>{ const d=dayKey(); (days[d]||={visits:0,games:0,reg:0})[k]++; for(const old of Object.keys(days).sort().slice(0,-30)) delete days[old]; dirty=true; };
  /* ile godzin w tym miesiącu serwer nie spał (darmowy hosting ma limit) */
  const started=Date.now(); let ticked=started;
  const tick=()=>{ const now=Date.now(), month=new Date(now).toISOString().slice(0,7), h=store.kv.hours?.month===month?store.kv.hours:{month,ms:0,since:ticked}; const next={...h,ms:h.ms+now-ticked}; ticked=now; return store.setKV('hours',next).catch(e=>console.error(e.message)); };
  setInterval(tick,600_000).unref();
  process.once('SIGTERM',()=>{ Promise.all([tick(),store.setKV('days',days),store.setKV('counters',counters)]).finally(()=>process.exit(0)); setTimeout(()=>process.exit(0),4000); });
  const body=(req:IncomingMessage,max=60_000)=>new Promise<any>((res,rej)=>{ let s=''; req.on('data',c=>{ s+=c; if(s.length>max){ rej(new Error('Za duże dane')); req.destroy(); } }); req.on('end',()=>{ try{ const o=JSON.parse(s||'{}'); res(o&&typeof o==='object'?o:{}); }catch{ rej(new Error('Zły format')); } }); req.on('error',rej); });
  const userOf=(req:IncomingMessage):User|undefined=>{ const t=(req.headers.authorization||'').replace(/^Bearer /,''); if(!t) return; const h=sha(t); for(const u of store.users.values()) if(u.tokens.includes(h)&&!u.banned) return u; };
  const cleanSave=(s:any)=>s&&typeof s==='object'&&!Array.isArray(s)&&JSON.stringify(s).length<30_000?{...s,settings:undefined}:null;
  const takeGift=async(u:User)=>{ const gift=u.gift||0, msg=u.msg||''; if(gift||msg){ u.gift=0; u.msg=''; await store.saveUser(u); } return {gift,msg}; };
  const session=async(u:User)=>{ const token=randomBytes(24).toString('hex'); u.tokens=[...u.tokens,sha(token)].slice(-5); u.seen=Date.now(); await store.saveUser(u); return {token,nick:u.nick,save:u.save,rev:u.rev,...await takeGift(u)}; };
  const setPassword=async(u:User,pass:string)=>{ u.salt=randomBytes(16).toString('hex'); u.hash=(await kdf(pass,u.salt,32)).toString('hex'); u.tokens=[]; };
  const isOwner=(req:IncomingMessage)=>{ const set=process.env.OWNER_PASSWORD; if(!set) return false; return timingSafeEqual(Buffer.from(sha(decode(String(req.headers['x-owner-key']||'')))),Buffer.from(sha(set))); };
  const cleanLinks=(l:any)=>(Array.isArray(l)?l:[]).slice(0,12).map((x:any)=>({label:String(x?.label||'').trim().slice(0,30),url:String(x?.url||'').trim().slice(0,200)})).filter(x=>x.label&&/^https?:\/\/[^\s"'<>]+$/i.test(x.url));

  interface Daily { day:string; list:{key:string;name:string;score:number;kills:number;wave:number}[]; last?:{name:string;score:number}[]; champ?:{key:string;name:string}|null; }
  const yesterday=(day:string)=>new Date(Date.parse(day+'T12:00:00Z')-864e5).toISOString().slice(0,10);
  const note=(u:User,msg:string)=>{ u.msg=(u.msg?u.msg+' ':'')+msg; };
  /** Dzisiejsza tablica. Pierwsze wywołanie po północy zamyka wczorajszą i koronuje zwycięzcę. */
  const daily=():Daily=>{
    const day=dayKey(), d:Daily|undefined=store.kv.daily; if(d?.day===day) return d;
    const top=d&&d.day===yesterday(day)?d.list[0]:undefined, u=top&&store.users.get(top.key);
    const next:Daily={day,list:[],last:d?.list.slice(0,3).map(({name,score})=>({name,score})),champ:u?{key:u.key,name:u.nick}:null};
    const log=(e:Error)=>console.error('Mistrz dnia:',e.message);
    store.setKV('daily',next).catch(log);
    if(u){ u.gift=(u.gift||0)+CHAMP_REWARD; note(u,`👑 Wygrałeś wczorajsze wyzwanie! Korona na dziś i ${CHAMP_REWARD} łusek.`); store.saveUser(u).catch(log); push(u,'Wygrałeś wczorajsze wyzwanie! Odbierz koronę.'); }
    return next;
  };
  const publicDaily=(d:Daily)=>({day:d.day,list:d.list.slice(0,20).map(({key,...x})=>x),last:d.last||[],champ:d.champ?.name||''});
  const bonus=()=>{ const e=store.kv.event; return e&&e.until>Date.now()?{mult:e.mult,until:e.until}:null; };
  const userByToken=(t:string)=>{ if(!t) return; const h=sha(t); for(const u of store.users.values()) if(u.tokens.includes(h)&&!u.banned) return u; };

  /* ---------- powiadomienia ---------- */
  const vapid=():{publicKey:string;privateKey:string}=>{ if(!store.kv.vapid) store.setKV('vapid',webpush.generateVAPIDKeys()).catch(e=>console.error('VAPID:',e.message)); return store.kv.vapid; };
  /** Wysyła powiadomienie na urządzenia gracza; wygasłe subskrypcje usuwa. */
  function push(u:User,body:string,url='./'){
    for(const s of u.push||[]){ const t=TR[s.lang]||((x:string)=>x);
      webpush.sendNotification(s.sub,JSON.stringify({title:'Carpageddon',body:t(body),url}),{vapidDetails:{subject:'https://github.com/ChefSP/Carpageddon',...vapid()},TTL:3600,timeout:8000})
        .catch(e=>{ if(e.statusCode===404||e.statusCode===410){ u.push=u.push!.filter(x=>x!==s); store.saveUser(u).catch(()=>{}); } });
    }
  }
  async function pushAction(u:User,b:any):Promise<[number,unknown]>{
    const without=(endpoint:string)=>(u.push||[]).filter(x=>x.sub.endpoint!==endpoint);
    if(b.do==='sub'){
      const s=b.sub, endpoint=String(s?.endpoint||''), p256dh=String(s?.keys?.p256dh||''), auth=String(s?.keys?.auth||'');
      let url:URL|null=null; try{ url=new URL(endpoint); }catch{}
      if(!url||url.protocol!=='https:'||url.port||!PUSH_HOSTS.test(url.hostname)||endpoint.length>600||p256dh.length<80||p256dh.length>100||auth.length<16||auth.length>40) return [400,{error:'Ta przeglądarka podała nieobsługiwany adres powiadomień.'}];
      // to samo urządzenie po zmianie konta
      for(const o of store.users.values()) if(o!==u&&o.push?.some(x=>x.sub.endpoint===endpoint)){ o.push=o.push.filter(x=>x.sub.endpoint!==endpoint); await store.saveUser(o); }
      u.push=[...without(endpoint),{sub:{endpoint,keys:{p256dh,auth}},lang:String(b.lang||'pl').slice(0,2)}].slice(-5);
    } else if(b.do==='unsub') u.push=without(String(b.endpoint||''));
    else if(b.do==='invite'){
      const room=live.roomOf(u.key), f=friendsOf(u).find(x=>x.nick===String(b.nick||''));
      if(!room||!f) return [400,{error:'Najpierw wejdź do pokoju.'}];
      if(limited('inv:'+u.key+':'+f.key,3)) return [429,{error:'Zaproszenie już poszło. Poczekaj chwilę.'}];
      if(!f.push?.length) return [200,{info:`${f.nick} nie ma włączonych powiadomień.`}];
      push(f,`${u.nick} zaprasza Cię do pokoju ${room.code}!`,'./?join='+room.code);
      return [200,{info:`Zaproszenie wysłane do ${f.nick}.`}];
    } else return [400,{error:'Nieznana akcja'}];
    await store.saveUser(u); return [200,{ok:true}];
  }

  /* ---------- znajomi ---------- */
  const friendsOf=(u:User)=>(u.friends||[]).flatMap(k=>{ const f=store.users.get(k); return f&&f.friends?.includes(u.key)?[f]:[]; });
  const friendList=(u:User)=>{ const d=daily(); return {
    friends:friendsOf(u).map(f=>({nick:f.nick,online:active.has(f.key)||!!live.roomOf(f.key),room:live.roomOf(f.key),today:d.list.find(x=>x.key===f.key)?.score||0}))
      .sort((a,b)=>Number(!!b.room)-Number(!!a.room)||Number(b.online)-Number(a.online)||a.nick.localeCompare(b.nick,'pl')),
    requests:(u.requests||[]).flatMap(k=>store.users.get(k)?.nick??[]) }; };
  const without=(l:string[]|undefined,k:string)=>(l||[]).filter(x=>x!==k);
  async function befriend(a:User,b:User){
    a.friends=[...without(a.friends,b.key),b.key]; b.friends=[...without(b.friends,a.key),a.key];
    a.requests=without(a.requests,b.key); b.requests=without(b.requests,a.key);
    await store.saveUser(a); await store.saveUser(b);
  }
  async function friendAction(u:User,what:string,nick:string):Promise<[number,unknown]>{
    const t=store.users.get(nick.trim().toLocaleLowerCase('pl'));
    if(!t||t.banned) return [404,{error:'Nie ma gracza o takim nicku.'}];
    if(t.key===u.key) return [400,{error:'Sam siebie już masz.'}];
    let info='';
    if(what==='add'||what==='accept'){
      if(u.friends?.includes(t.key)&&t.friends?.includes(u.key)) info='Już jesteście znajomymi.';
      else if((u.friends?.length||0)>=50||(t.friends?.length||0)>=50) return [400,{error:'Lista znajomych jest pełna (50).'}];
      else if(u.requests?.includes(t.key)){ await befriend(u,t); info=`${t.nick} to teraz Twój znajomy.`; }
      else if(what==='add'){ if((t.requests?.length||0)>=50) return [400,{error:'Ten gracz ma za dużo zaproszeń.'}]; t.requests=[...without(t.requests,u.key),u.key]; await store.saveUser(t); info=`Zaproszenie wysłane do ${t.nick}.`; push(t,`${u.nick} zaprasza Cię do znajomych.`); }
    } else if(what==='decline'){ u.requests=without(u.requests,t.key); await store.saveUser(u); }
    else if(what==='remove'){ u.friends=without(u.friends,t.key); t.friends=without(t.friends,u.key); await store.saveUser(u); await store.saveUser(t); }
    else return [400,{error:'Nieznana akcja'}];
    return [200,{...friendList(u),info}];
  }
  async function deleteAccount(key:string){
    await store.deleteUser(key);
    for(const o of store.users.values()) if(o.friends?.includes(key)||o.requests?.includes(key)){ o.friends=without(o.friends,key); o.requests=without(o.requests,key); await store.saveUser(o); }
  }

  /** Przywraca kopię z panelu. Niczego nie kasuje; istniejące konta zachowują obecne hasło. */
  async function restore(d:any):Promise<[number,unknown]>{
    if(!d||!Array.isArray(d.users)||!d.kv||typeof d.kv!=='object') return [400,{error:'To nie jest plik kopii z tego panelu.'}];
    const keys=(l:unknown)=>Array.isArray(l)?l.filter((x):x is string=>typeof x==='string').slice(0,60):[];
    let updated=0, created=0, noPass=0;
    for(const x of d.users){
      if(!x||typeof x.nick!=='string'||!/^[\p{L}\p{N} _-]{3,14}$/u.test(x.nick)) continue;
      const key=x.nick.toLocaleLowerCase('pl'), old=store.users.get(key);
      const u:User={key,nick:x.nick,salt:old?.salt||'',hash:old?.hash||'',tokens:old?.tokens||[],push:old?.push,created:+x.created||Date.now(),seen:+x.seen||Date.now(),
        save:cleanSave(x.save),rev:Math.max(old?.rev||0,+x.rev||0)+1,banned:!!x.banned,gift:+x.gift||0,msg:String(x.msg||'').slice(0,600),friends:keys(x.friends),requests:keys(x.requests)};
      if(!old){
        if(/^[0-9a-f]{32}$/.test(x.salt)&&/^[0-9a-f]{64}$/.test(x.hash)){ u.salt=x.salt; u.hash=x.hash; }
        else { await setPassword(u,randomBytes(24).toString('hex')); noPass++; }
      }
      await store.saveUser(u); if(old) updated++; else created++;
    }
    const kv=d.kv;
    if(Array.isArray(kv.links)) await store.setKV('links',cleanLinks(kv.links));
    if(typeof kv.news==='string') await store.setKV('news',kv.news.slice(0,200));
    if(Array.isArray(kv.scores)) await store.setKV('scores',kv.scores.slice(0,200));
    if(Array.isArray(kv.feedback)) await store.setKV('feedback',kv.feedback.slice(0,200));
    if(typeof kv.regOff==='boolean') await store.setKV('regOff',kv.regOff);
    if(kv.event&&+kv.event.until>Date.now()) await store.setKV('event',{mult:Math.min(5,+kv.event.mult||1),until:+kv.event.until});
    if(kv.daily?.day===dayKey()&&Array.isArray(kv.daily.list)) await store.setKV('daily',kv.daily); // stara tablica przyznałaby koronę drugi raz
    for(const k of ['visits','games'] as const) counters[k]=Math.max(counters[k],+kv.counters?.[k]||0);
    for(const [day,v] of Object.entries<any>(kv.days||{})) if(/^\d{4}-\d\d-\d\d$/.test(day)&&!days[day]) days[day]={visits:+v.visits||0,games:+v.games||0,reg:+v.reg||0};
    await store.setKV('counters',counters); await store.setKV('days',days);
    return [200,{updated,created,noPass}];
  }

  async function route(req:IncomingMessage,url:string):Promise<[number,unknown]>{
    const ip=String(req.headers['cf-connecting-ip']||req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
    if(url==='/api/public') return [200,{links:store.kv.links||[],news:store.kv.news||'',champ:daily().champ?.name||'',bonus:bonus()}];
    if(url==='/api/daily'&&req.method==='GET') return [200,publicDaily(daily())];
    if(url==='/api/me'){ const u=userOf(req); return u?[200,{nick:u.nick,save:u.save,rev:u.rev,...await takeGift(u)}]:[401,{error:'Zaloguj się ponownie.'}]; }
    if(url==='/api/friends'&&req.method==='GET'){ const u=userOf(req); return u?[200,friendList(u)]:[401,{error:'Zaloguj się ponownie.'}]; }
    if(url==='/api/push'&&req.method==='GET') return [200,{key:vapid().publicKey}];
    if(url.startsWith('/api/owner/')){
      if(!process.env.OWNER_PASSWORD) return [404,{error:'Panel wyłączony: ustaw zmienną OWNER_PASSWORD na serwerze.'}];
      if((hits.get('owner:'+ip)?.n||0)>10) return [429,{error:'Za dużo prób. Poczekaj 10 minut.'}];
      if(!isOwner(req)){ limited('owner:'+ip,10); return [401,{error:'Złe hasło.'}]; }
      if(url==='/api/owner/overview'){
        const now=Date.now(), list=[...store.users.values()];
        return [200,{db:store.kind, accounts:list.length, online:active.size, onlineNames:[...active.values()].map(a=>a.nick||'gość'), day:list.filter(u=>now-u.seen<864e5).length, week:list.filter(u=>now-u.seen<7*864e5).length,
          ...counters, rooms:live.rooms(), links:store.kv.links||[], news:store.kv.news||'', bonus:bonus(), regOff:!!store.kv.regOff, champ:daily().champ?.name||'', daily:daily().list.slice(0,20).map(x=>({name:x.name,score:x.score})), scores:(store.kv.scores||[]).slice(0,50),
          feedback:store.kv.feedback||[], days, uptime:Date.now()-started, hours:{ms:(store.kv.hours?.month===new Date().toISOString().slice(0,7)?store.kv.hours.ms:0)+Date.now()-ticked,since:store.kv.hours?.since||started}, memory:Math.round(process.memoryUsage().rss/1048576),
          users:list.sort((a,b)=>b.seen-a.seen).slice(0,500).map(u=>({key:u.key,nick:u.nick,created:u.created,seen:u.seen,banned:!!u.banned,scales:Math.max(0,(u.save?.scales||0)+(u.gift||0)),kills:u.save?.stats?.kills||0,games:u.save?.stats?.games||0}))}];
      }
      if(url==='/api/owner/export') { const {vapid:_,...kv}=store.kv; return [200,{at:new Date().toISOString(),kv,users:[...store.users.values()].map(({tokens,push,...u})=>u)}]; } // z hasłami w postaci skrótów, żeby dało się przywrócić konta
      if(url.startsWith('/api/owner/player/')){ const u=store.users.get(url.slice('/api/owner/player/'.length)); if(!u) return [404,{error:'Nie ma takiego konta.'}]; const s:any=u.save||{};
        return [200,{nick:u.nick,level:(s.level||0)+1,rebirth:s.rebirth||0,scales:s.scales||0,bikes:(s.bikes||[0]).length,weapons:(s.weapons||[0,1]).length,stats:s.stats||{},ach:s.ach||[],friends:friendsOf(u).map(f=>f.nick)}]; }
      if(req.method!=='POST') return [405,{error:'POST'}];
      if(url==='/api/owner/import') return restore((await body(req,8_000_000)).backup);
      const b=await body(req), u=store.users.get(String(b.key||''));
      switch(b.do){
        case 'links': await store.setKV('links',cleanLinks(b.links)); break;
        case 'news': await store.setKV('news',String(b.news||'').slice(0,200)); { const n=String(store.kv.news||''); if(n) for(const x of store.users.values()) push(x,n); } break;
        case 'messageAll': { const text=String(b.text||'').trim().slice(0,200); if(!text) return [400,{error:'Pusta wiadomość.'}]; for(const x of store.users.values()){ x.msg=(x.msg?x.msg+' ':'')+'✉ Właściciel: '+text; await store.saveUser(x); push(x,'Właściciel: '+text); } break; }
        case 'delFeedback': await store.setKV('feedback',(store.kv.feedback||[]).filter((x:any)=>x.id!==b.id)); break;
        case 'clearScores': await store.setKV('scores',[]); break;
        case 'clearDaily': await store.setKV('daily',{...daily(),list:[]}); break;
        case 'event': { const mult=Math.floor(Number(b.mult)||0), hours=Math.max(0,Math.min(720,Number(b.hours)||0)); await store.setKV('event',mult>1&&hours>0?{mult:Math.min(5,mult),until:Date.now()+hours*36e5}:null); break; }
        case 'registration': await store.setKV('regOff',!store.kv.regOff); break;
        case 'giftAll': { const n=Math.max(-1e6,Math.min(1e6,Math.floor(Number(b.amount)||0))); if(!n) return [400,{error:'Podaj liczbę.'}]; for(const x of store.users.values()){ x.gift=(x.gift||0)+n; await store.saveUser(x); } break; }
        case 'message': { const text=String(b.text||'').trim().slice(0,200); if(!u||!text) return [400,{error:'Pusta wiadomość.'}]; note(u,'✉ Właściciel: '+text); await store.saveUser(u); push(u,'Właściciel: '+text); break; }
        case 'logoutUser': if(u){ u.tokens=[]; await store.saveUser(u); } break;
        case 'closeRoom': live.closeRoom(String(b.code||'')); break;
        case 'delScore': await store.setKV('scores',(store.kv.scores||[]).filter((_:unknown,i:number)=>i!==b.index)); break;
        case 'delete': if(u) await deleteAccount(u.key); break;
        case 'ban': if(u){ u.banned=!u.banned; if(u.banned) u.tokens=[]; await store.saveUser(u); } break;
        case 'password': if(!u||String(b.password||'').length<6) return [400,{error:'Hasło: minimum 6 znaków.'}]; await setPassword(u,String(b.password)); await store.saveUser(u); break;
        case 'scales': if(u){ u.gift=(u.gift||0)+Math.max(-1e6,Math.min(1e6,Math.floor(Number(b.amount)||0))); await store.saveUser(u); } break;
        default: return [400,{error:'Nieznana akcja'}];
      }
      return [200,{ok:true}];
    }
    if(req.method!=='POST') return [404,{error:'Nie ma'}];
    const b=await body(req);
    if(url==='/api/feedback'){
      const text=String(b.text||'').trim().slice(0,1000);
      if(text.length<5) return [400,{error:'Napisz trochę więcej.'}];
      if(limited('fb:'+ip,5)) return [429,{error:'Za dużo zgłoszeń. Spróbuj za 10 minut.'}];
      const item={id:randomBytes(6).toString('hex'),at:Date.now(),type:['bug','idea','other'].includes(b.type)?b.type:'other',text,nick:userOf(req)?.nick||'gość',contact:String(b.contact||'').trim().slice(0,80),info:String(b.info||'').slice(0,200)};
      await store.setKV('feedback',[item,...(store.kv.feedback||[])].slice(0,200));
      return [200,{ok:true}];
    }
    if(url==='/api/event'){
      if(limited('ev:'+ip,600)) return [429,{}];
      const u=userOf(req); const cid=u?.key||'g:'+String(b.cid||ip).slice(0,40);
      if(u) active.delete('g:'+String(b.cid||ip).slice(0,40));
      if(active.size<5000) active.set(cid,{at:Date.now(),nick:u?.nick});
      if(u&&Date.now()-u.seen>600_000){ u.seen=Date.now(); await store.saveUser(u); } // rzadko, żeby nie budzić bazy
      if(b.type==='visit'){ counters.visits++; count('visits'); } if(b.type==='game'){ counters.games++; count('games'); }
      return [200,{ok:true,req:u?.requests?.length||0}];
    }
    if(url==='/api/register'){
      if(store.kv.regOff) return [403,{error:'Rejestracja jest chwilowo wyłączona.'}];
      const nick=String(b.nick||'').trim(), pass=String(b.password||''), key=nick.toLocaleLowerCase('pl');
      if(!/^[\p{L}\p{N} _-]{3,14}$/u.test(nick)) return [400,{error:'Nick: 3–14 liter, cyfr, spacji, _ lub -.'}];
      if(pass.length<6||pass.length>100) return [400,{error:'Hasło: od 6 do 100 znaków.'}];
      if(store.users.has(key)) return [409,{error:'Ten nick jest zajęty.'}];
      if(limited('reg:'+ip,8)||store.users.size>=20000) return [429,{error:'Za dużo rejestracji. Spróbuj później.'}];
      const u:User={key,nick,salt:'',hash:'',tokens:[],created:Date.now(),seen:Date.now(),save:cleanSave(b.save),rev:1};
      store.users.set(key,u); count('reg'); await setPassword(u,pass); return [200,await session(u)];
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
    if(url==='/api/account'){
      if(limited('acc:'+u.key,15)) return [429,{error:'Za dużo prób. Poczekaj 10 minut.'}];
      const right=async(p:unknown)=>timingSafeEqual(await kdf(String(p||'').slice(0,100),u.salt,32),Buffer.from(u.hash,'hex'));
      const fresh=async(info:string)=>{ const token=randomBytes(24).toString('hex'); u.tokens=[sha(token)]; await store.saveUser(u); return [200,{token,info}] as [number,unknown]; };
      if(b.do==='logoutOthers') return fresh('Inne urządzenia zostały wylogowane.');
      if(b.do==='password'){
        const pass=String(b.password||'');
        if(!await right(b.old)) return [403,{error:'Obecne hasło się nie zgadza.'}];
        if(pass.length<6||pass.length>100) return [400,{error:'Hasło: od 6 do 100 znaków.'}];
        await setPassword(u,pass); return fresh('Hasło zmienione.');
      }
      if(b.do==='delete'){ if(!await right(b.password)) return [403,{error:'Hasło się nie zgadza.'}]; await deleteAccount(u.key); return [200,{deleted:true}]; }
      return [400,{error:'Nieznana akcja'}];
    }
    if(url==='/api/friends'){ if(limited('fr:'+u.key,120)) return [429,{error:'Za dużo prób. Poczekaj chwilę.'}]; return friendAction(u,String(b.do),String(b.nick||'').slice(0,20)); }
    if(url==='/api/push'){ if(limited('push:'+u.key,60)) return [429,{error:'Za dużo prób. Poczekaj chwilę.'}]; return pushAction(u,b); }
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
      u.save=s; u.rev++; u.did=did; u.seen=Date.now(); await store.saveUser(u); return [200,{rev:u.rev,...await takeGift(u)}];
    }
    return [404,{error:'Nie ma'}];
  }
  const handler=async(req:IncomingMessage,res:ServerResponse,url:string)=>{
    let out:[number,unknown];
    try{ out=await route(req,url); }catch(e){ console.error('API',url,(e as Error).message); out=[500,{error:'Błąd serwera. Spróbuj za chwilę.'}]; }
    res.writeHead(out[0],{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(out[1]));
  };
  return Object.assign(handler,{ userByToken, championKey:()=>daily().champ?.key||'' });
}
