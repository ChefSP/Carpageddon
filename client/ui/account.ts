// Konto gracza: postęp trzymany na serwerze, żeby przetrwał aktualizacje, czyszczenie przeglądarki i zmianę urządzenia.
import { idle } from './idle';
import { applySave, resetSave, persist, onPersist, type Save } from './save';

export interface Link { label:string; url:string; }
const get=(k:string)=>{ try{ return localStorage.getItem(k); }catch{ return null; } };
const set=(k:string,v:string|null)=>{ try{ v===null?localStorage.removeItem(k):localStorage.setItem(k,v); }catch{} };
const rand=()=>Math.random().toString(36).slice(2,12);

export class Account {
  token=get('carp.token'); nick=get('carp.nick'); status=''; links:Link[]=[]; news='';
  champ=''; bonus:{mult:number;until:number}|null=null; notice=''; requests=0;
  private rev=+(get('carp.rev')||0); private dirty=get('carp.dirty')==='1'; private ver=0; private timer=0; private busy=false; private managing=false; private applying=false; private ready=false;
  private cid=get('carp.cid')||rand()+rand();
  constructor(private save:Save, private changed:()=>void){
    set('carp.cid',this.cid);
    onPersist(()=>{ if(this.applying||!this.token) return; this.ver++; this.mark(true); this.schedule(1500); });
  }
  private mark(d:boolean){ this.dirty=d; set('carp.dirty',d?'1':null); }
  private async call(path:string,body?:unknown):Promise<{status:number;data:any}>{
    const used=this.token;
    const r=await fetch('/api/'+path,{method:body?'POST':'GET',keepalive:path==='save',headers:{'Content-Type':'application/json',...(this.token?{Authorization:'Bearer '+this.token}:{})},body:body?JSON.stringify(body):undefined});
    // odpowiedź „zaloguj się” na stary klucz (właśnie zmieniamy hasło) nie może wylogować
    const stale=r.status===401&&(used!==this.token||(this.managing&&path!=='account'));
    return {status:stale?0:r.status,data:await r.json().catch(()=>({}))};
  }
  private write(fn:()=>void){ this.applying=true; fn(); persist(this.save); this.applying=false; }
  private adopt(data:Partial<Save>|null,rev:number){ this.rev=rev; set('carp.rev',String(rev)); if(data){ this.write(()=>applySave(this.save,data)); this.mark(false); } else { this.mark(true); this.schedule(0); } this.changed(); }
  private gift(n=0,msg=''){
    if(!n&&!msg) return;
    if(n){ this.write(()=>this.save.scales=Math.max(0,this.save.scales+n)); this.mark(true); this.ver++; this.schedule(500); }
    this.notice=msg||(n>0?`Prezent od właściciela: +${n} łusek!`:''); if(this.notice) this.status=this.notice; this.changed();
  }
  private drop(msg:string){ this.token=this.nick=null; this.requests=0; set('carp.token',null); set('carp.nick',null); this.mark(false); this.ready=false; this.status=msg; this.changed(); }
  private schedule(ms:number){ clearTimeout(this.timer); this.timer=window.setTimeout(()=>this.push(),ms); }

  async start(){
    this.event('visit'); setInterval(()=>{ if(!idle()){ this.event('ping'); this.refresh(); if(this.token&&(!this.ready||this.dirty)) this.ready?this.push():this.pull(); } },60_000);
    this.refresh();
    await this.pull();
  }
  private refresh(){
    this.call('public').then(r=>{ if(r.status!==200) return; const {links=[],news='',champ='',bonus=null}=r.data;
      if(JSON.stringify([links,news,champ,bonus])===JSON.stringify([this.links,this.news,this.champ,this.bonus])) return;
      Object.assign(this,{links,news,champ,bonus}); this.changed(); }).catch(()=>{});
  }
  /** Lista znajomych; z `action` najpierw coś zmienia. null = brak połączenia. */
  async friends(action?:{do:string;nick:string}):Promise<{status:number;data:any}|null>{
    try{ const r=await this.call('friends',action); if(r.status===200) this.requests=r.data.requests.length; return r; }catch{ return null; }
  }
  private async pull(){
    if(!this.token) return;
    try{
      const {status,data}=await this.call('me');
      if(status===401) return this.drop('Zaloguj się ponownie.');
      if(status!==200) return;
      this.ready=true;
      if(this.dirty&&data.rev===this.rev) await this.push(); else this.adopt(data.save,data.rev);
      this.gift(data.gift,data.msg);
    }catch{ /* offline — spróbujemy później */ }
  }
  async push(){
    if(!this.token||!this.ready||this.busy||this.managing) return;
    this.busy=true; const ver=this.ver;
    try{
      const {settings,...progress}=this.save;
      const {status,data}=await this.call('save',{save:progress,rev:this.rev,did:this.cid});
      if(status===200){ this.rev=data.rev; set('carp.rev',String(data.rev)); if(ver===this.ver) this.mark(false); else this.schedule(1000); this.gift(data.gift,data.msg); }
      else if(status===409) this.adopt(data.save,data.rev); // nowszy zapis z innego urządzenia
      else if(status===401) this.drop('Zaloguj się ponownie.');
    }catch{ this.schedule(15000); } finally{ this.busy=false; }
  }
  /** Ranking wyzwania dnia; z `run` najpierw zgłasza wynik (wymaga konta). null = brak połączenia. */
  async daily(run?:{day:string;score:number;kills:number;wave:number}):Promise<{status:number;data:any}|null>{
    try{ return await this.call('daily',run); }catch{ return null; }
  }
  /** Zmiana hasła, wylogowanie innych urządzeń, usunięcie konta. */
  async manage(body:{do:string;old?:string;password?:string}){
    this.managing=true;
    try{
      const {status,data}=await this.call('account',body);
      if(status!==200){ this.status=data.error||'Nie udało się.'; return this.changed(); }
      if(data.deleted){ this.drop('Konto usunięte. Postęp został na tym urządzeniu.'); return; }
      this.token=data.token; set('carp.token',data.token); this.status=data.info; this.changed();
    }catch{ this.status='Brak połączenia z serwerem. Spróbuj za minutę.'; this.changed(); }
    finally{ this.managing=false; if(this.dirty) this.schedule(500); }
  }
  event(type:'visit'|'game'|'ping'){ this.call('event',{type,cid:this.cid}).then(r=>{ const n=r.data?.req; if(typeof n==='number'&&n!==this.requests){ this.requests=n; this.changed(); } }).catch(()=>{}); }

  async enter(kind:'login'|'register',nick:string,password:string){
    this.status='Chwila…'; this.changed();
    try{
      const {settings,...progress}=this.save;
      const {status,data}=await this.call(kind,{nick,password,...(kind==='register'?{save:progress}:{})});
      if(status!==200){ this.status=data.error||'Nie udało się.'; return this.changed(); }
      this.token=data.token; this.nick=data.nick; set('carp.token',data.token); set('carp.nick',data.nick); this.ready=true;
      this.status=kind==='register'?'Konto założone — postęp zapisany!':'Zalogowano, postęp wczytany.';
      this.adopt(data.save,data.rev); this.save.name=data.nick; persist(this.save); this.gift(data.gift,data.msg); this.changed();
    }catch{ this.status='Brak połączenia z serwerem. Spróbuj za minutę.'; this.changed(); }
  }
  async logout(){
    await this.push();
    if(this.dirty){ this.status='Nie udało się zapisać postępu — spróbuj za chwilę.'; return this.changed(); }
    this.call('logout',{}).catch(()=>{}); this.drop('Wylogowano. Postęp czeka na koncie.');
    this.write(()=>resetSave(this.save)); this.changed();
  }
}
