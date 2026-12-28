import { createWorld, addPlayer, setRebirth, setCurses, type World } from '../../shared/sim/core';
import { step, choosePerk } from '../../shared/sim/step';
import { dayLevel, daySeed } from '../../shared/daily';
import { idleFor } from '../ui/idle';
import { moveBike } from '../../shared/sim/player';
import { emptyInput, type Input, type State, type Ev, type Loadout, type Mode, type C2S, type S2C, type Player } from '../../shared/types';

/** Gra widzi tylko ten interfejs — nie wie, czy symulacja działa lokalnie, czy na serwerze. */
export interface Session { readonly you:number; readonly online:boolean; update(input:Input,dt:number):{state:State|null;events:Ev[]}; perk(id:string):void; destroy():void; }

export class LocalSession implements Session {
  readonly you=1; readonly online=false;
  w:World; private acc=0;
  readonly day?:string;
  constructor(mode:Mode,level:number,loadout:Loadout,day?:string,curses:string[]=[]){ this.day=day; this.w=day?createWorld(mode,dayLevel(day),daySeed(day)):createWorld(mode,level); setRebirth(this.w,loadout.rebirth||0); setCurses(this.w,curses); addPlayer(this.w,1,loadout); }
  private latch:Partial<Input>={};
  update(input:Input,dt:number){
    for(const k of ['jump','bomb','reload','horn','boost'] as const) if(input[k]) this.latch[k]=true;
    this.acc=Math.min(.2,this.acc+dt);
    while(this.acc>=1/60){
      this.acc-=1/60;
      step(this.w,new Map([[1,{...input,jump:!!this.latch.jump,bomb:!!this.latch.bomb,reload:!!this.latch.reload,horn:!!this.latch.horn,boost:!!this.latch.boost}]]),1/60);
      this.latch={};
    }
    const events=this.w.events.splice(0);
    return {state:this.w.s,events};
  }
  perk(id:string){ choosePerk(this.w,1,id); }
  destroy(){}
}

export class Connection {
  /** Zamyka po cichu (bez komunikatu o zerwaniu i bez ponownego łączenia). */
  drop(){ const ws=this.ws; this.ws=undefined; ws?.close(); }
  ws?:WebSocket; token:()=>string|null=()=>null; on:(m:S2C)=>void=()=>{}; onClose:()=>void=()=>{};
  open():Promise<void>{
    if(this.ws?.readyState===WebSocket.OPEN) return Promise.resolve();
    return new Promise((res,rej)=>{
      let ws:WebSocket; try{ ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`); }catch{ return rej(new Error('Brak połączenia z serwerem.')); }
      const timer=setTimeout(()=>{ ws.close(); rej(new Error('Serwer nie odpowiada. Jeśli spał, spróbuj za minutę.')); },15000);
      ws.onopen=()=>{ clearTimeout(timer); this.ws=ws; this.hello(); res();
        // podtrzymanie połączenia w poczekalni (hosting usypia bezczynne serwery)
        const keep=setInterval(()=>{ if(ws.readyState!==WebSocket.OPEN) clearInterval(keep); else if(!idleFor(10)) this.send({t:'ping',at:performance.now()}); },25000); };
      ws.onerror=()=>{ clearTimeout(timer); rej(new Error('Brak połączenia z serwerem. Odśwież stronę za chwilę.')); };
      ws.onmessage=e=>{ try{ this.on(JSON.parse(e.data)); }catch(err){ console.error(err); } };
      ws.onclose=()=>{ if(this.ws===ws){ this.ws=undefined; this.onClose(); } };
    });
  }
  /** Przedstawia się serwerowi (znajomi widzą pokój, mistrz dostaje koronę). */
  hello(){ const t=this.token(); if(t) this.send({t:'auth',token:t}); }
  send(m:C2S){ if(this.ws?.readyState===WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
}

const lerp=(a:number,b:number,k:number)=>a+(b-a)*k;
export class NetSession implements Session {
  readonly online=true; ping=0;
  private snaps:{state:State;at:number}[]=[]; private events:Ev[]=[]; private me?:Player; private seq=0; private sendT=0; private latch={jump:false,bomb:false,reload:false,horn:false,boost:false}; private pingT=0;
  constructor(private conn:Connection, readonly you:number){}
  receive(m:S2C){
    if(m.t==='pong') this.ping=Math.round(performance.now()-m.at);
    if(m.t!=='snap') return;
    for(const p of m.state.players) p.res=p.res.map(n=>n<0?Infinity:n);
    this.snaps.push({state:m.state,at:performance.now()}); if(this.snaps.length>8) this.snaps.shift();
    this.events.push(...m.events);
    const srv=m.state.players.find(p=>p.id===this.you);
    if(srv){
      if(!this.me) this.me={...srv};
      else { // uzgodnienie predykcji z serwerem
        const lag=Math.min(.15,this.ping/1000), ex=srv.x+srv.vx*lag, ez=srv.z+srv.vz*lag;
        const err=Math.hypot(ex-this.me.x,ez-this.me.z);
        const k=err>4?1:.12; this.me.x=lerp(this.me.x,ex,k); this.me.z=lerp(this.me.z,ez,k);
        const {x,y,z,vx,vy,vz,dashT,dashX,dashZ,dashHeld,boosting}=this.me; Object.assign(this.me,srv,{x,y,z,vx,vy,vz,dashT,dashX,dashZ,dashHeld,boosting});
        if(err>4) Object.assign(this.me,{y:srv.y,vx:srv.vx,vy:srv.vy,vz:srv.vz});
      }
    }
  }
  update(input:Input,dt:number){
    for(const k of ['jump','bomb','reload','horn','boost'] as const) if(input[k]) this.latch[k]=true;
    this.sendT+=dt; this.pingT-=dt;
    if(this.sendT>=1/30){ this.sendT=0; this.conn.send({t:'input',input:{...input,...this.latch,seq:++this.seq}}); this.latch={jump:false,bomb:false,reload:false,horn:false,boost:false}; }
    if(this.pingT<=0){ this.pingT=2; this.conn.send({t:'ping',at:performance.now()}); }
    if(this.me) moveBike(this.me,input,Math.min(dt,.05));
    const events=this.events.splice(0);
    if(!this.snaps.length) return {state:null,events};
    // interpolacja: renderujemy świat ~100 ms w przeszłości
    const rt=performance.now()-100;
    let i=this.snaps.length-1; while(i>0&&this.snaps[i].at>rt) i--;
    const a=this.snaps[i], b=this.snaps[Math.min(i+1,this.snaps.length-1)];
    const k=b.at>a.at?Math.max(0,Math.min(1,(rt-a.at)/(b.at-a.at))):1;
    const mix=<T extends {id:number;x:number;z:number;y?:number}>(A:T[],B:T[]):T[]=>{ const m=new Map(A.map(o=>[o.id,o])); return B.map(o=>{ const p=m.get(o.id); if(!p) return o; const r={...o,x:lerp(p.x,o.x,k),z:lerp(p.z,o.z,k)} as T; if(o.y!==undefined) r.y=lerp(p.y!,o.y,k); return r; }); };
    const S=b.state;
    const state:State={...S, dist:lerp(a.state.dist,S.dist,k), enemies:mix(a.state.enemies,S.enemies), vehicles:mix(a.state.vehicles,S.vehicles), bullets:mix(a.state.bullets,S.bullets), pickups:mix(a.state.pickups,S.pickups), obstacles:mix(a.state.obstacles,S.obstacles),
      boss:S.boss&&a.state.boss?mix([a.state.boss],[S.boss])[0]:S.boss,
      players:mix(a.state.players,S.players).map(p=>p.id===this.you&&this.me?{...this.me,hp:p.hp,alive:p.alive}:p)};
    return {state,events};
  }
  perk(id:string){ this.conn.send({t:'perk',id}); }
  destroy(){ this.conn.send({t:'leave'}); }
}
export { emptyInput };
