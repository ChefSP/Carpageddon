// Test protokołu: pokoje publiczne/prywatne, błędy, dołączanie w trakcie, zmiana gospodarza, ranking.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import WebSocket from 'ws';
import assert from 'node:assert';
rmSync('/tmp/carp-net',{recursive:true,force:true});
const srv=spawn('node',['dist/server.js'],{env:{...process.env,PORT:'3222',DATA_DIR:'/tmp/carp-net'},stdio:['ignore','ignore','inherit']});
await new Promise(r=>setTimeout(r,600));
const client=()=>new Promise(res=>{ const ws=new WebSocket('ws://localhost:3222'); const log=[]; const waiters=[]; ws.on('message',d=>{ const m=JSON.parse(d); log.push(m); for(const w of [...waiters]) if(w.f(m)){ waiters.splice(waiters.indexOf(w),1); w.res(m); } });
  ws.on('open',()=>res({ws,log,send:m=>ws.send(JSON.stringify(m)),wait:(f,ms=150000)=>{ const done=waiters; return new Promise((res,rej)=>{ done.push({f,res}); setTimeout(()=>rej(new Error('timeout')),ms).unref(); }); }})); });
const lo=name=>({name,bike:0,color:0xd83a2e,upgrades:{},weapons:[0,1]});
const ask=(c,msg,type)=>{ const p=c.wait(m=>m.t===type,5000); c.send(msg); return p; };
try{
  const a=await client(), b=await client(), c=await client();
  const j=await ask(a,{t:'create',loadout:lo('A<script>'),isPublic:false,mode:'campaign',level:0},'joined');
  assert.equal((await ask(b,{t:'list'},'rooms')).rooms.length,0,'prywatny pokój nie może być na liście');
  assert.match((await ask(b,{t:'join',code:'????',loadout:lo('B')},'error')).msg,/kodzie/);
  const lob=await ask(b,{t:'join',code:j.code.toLowerCase(),loadout:lo('B')},'lobby');
  assert.equal(lob.players.length,2); assert.equal(lob.players[0].name,'Ascript');
  assert.match((await ask(a,{t:'start'},'error')).msg,/gotowi/);
  b.send({t:'ready',ready:true}); await new Promise(r=>setTimeout(r,100));
  await ask(a,{t:'start'},'start');
  await a.wait(m=>m.t==='snap',3000);
  b.ws.send('śmieci'); b.send({t:'input',input:{sx:1e99,ax:'x'}});
  const late=c.wait(m=>m.t==='snap'&&m.state.players.length===3,5000); c.send({t:'join',code:j.code,loadout:lo('C')}); await late;
  const newHost=b.wait(m=>m.t==='lobby'&&m.players[0].name==='B',5000); a.ws.close(); await newHost;
  console.log('pokoje OK, czekam na koniec gry (bierni gracze)…');
  c.ws.close();
  // gracz B podjeżdża do przodu i strzela, żeby mieć punkty, a potem daje się zjeść
  const shoot=setInterval(()=>{ const s=[...b.log].reverse().find(m=>m.t==='snap')?.state; const e=s?.enemies[0]??s?.vehicles[0]; if(e&&s.totalKills<5) b.send({t:'input',input:{fire:true,ax:e.x,ay:e.y??1.5,az:e.z}}); else b.send({t:'input',input:{fire:false,sz:.6,sx:Math.sin(Date.now()/900)}}); },50);
  await b.wait(m=>m.t==='snap'&&(m.state.phase==='over'||m.state.phase==='win'),240000); clearInterval(shoot);
  const sc=(await ask(b,{t:'scores'},'scores')).scores; assert.ok(sc.length>=1,'brak wyniku w rankingu'); console.log('ranking:',sc[0]);
  await ask(b,{t:'start'},'start'); console.log('restart OK');
  const st=await fetch('http://localhost:3222/'); assert.equal(st.status,200); assert.equal((await fetch('http://localhost:3222/..%2f..%2fpackage.json')).status,404);
  console.log('NET OK'); process.exitCode=0;
}catch(e){ console.error(e); process.exitCode=1; }
finally{ srv.kill(); setTimeout(()=>process.exit(),200); }
