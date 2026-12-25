// Test end-to-end w prawdziwej przeglądarce: solo z pliku, potem dwóch graczy przez serwer.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';
const shots=process.env.SHOTS||'tests/shots';
const exe=process.env.CHROME||undefined;
const browser=await chromium.launch({executablePath:exe,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const errors=[]; const watch=(p,n)=>{ p.on('pageerror',e=>errors.push(n+': '+e.message)); p.on('console',m=>{ if(m.type()==='error') errors.push(n+': '+m.text()); }); };
const wait=ms=>new Promise(r=>setTimeout(r,ms));

const solo=await browser.newPage({viewport:{width:1280,height:720}}); watch(solo,'solo');
await solo.goto('file://'+path.resolve('dist/carpageddon-solo.html'));
await wait(3000); await solo.screenshot({path:shots+'/01-menu.png'});
await solo.click('[data-go=garage]'); await wait(1200); await solo.screenshot({path:shots+'/02-garage.png'});
await solo.click('[data-go=main]'); await solo.click('[data-go=play]'); await solo.click('[data-act=solo]');
await wait(2000);
await solo.mouse.move(640,260); await solo.mouse.down();
await solo.evaluate(()=>{ const w=window.__carp.session.w; const p=w.s.players[0]; p.inv=999; });
await wait(9000); await solo.screenshot({path:shots+'/03-wies.png'});
// przeskok do bossów w różnych lokacjach
for(const [i,lvl] of [[4,1],[5,3],[6,5],[7,6]]){
  await solo.evaluate(lvl=>{ const w=window.__carp.session.w,s=w.s; s.level=lvl; s.wave=3; s.phase='intro'; s.phaseT=.1; s.enemies=[]; s.vehicles=[]; s.obstacles=[]; s.boss=null; w.queue=[]; w.loose=[]; s.players[0].inv=999; },lvl);
  await wait(9000); await solo.screenshot({path:`${shots}/0${i}-boss-l${lvl}.png`});
}
console.log('solo:',await solo.evaluate(()=>{ const s=window.__carp.state; return {phase:s.phase,boss:s.boss?.type,hp:s.boss?.hp,kills:s.totalKills,draws:window.__carp.view.renderer.info.render.calls}; }));
await solo.mouse.up(); await solo.keyboard.press('Escape'); await wait(500); await solo.screenshot({path:shots+'/08-pauza.png'}); await solo.click('[data-act=quit]'); await solo.close();

const server=spawn('node',['dist/server.js'],{env:{...process.env,PORT:'3111',DATA_DIR:'/tmp/carp-data'}});
server.stderr.on('data',d=>errors.push('server: '+d)); await wait(800);
const mk=async n=>{ const c=await browser.newContext({viewport:{width:960,height:600}}); const p=await c.newPage(); watch(p,n); await p.goto('http://localhost:3111'); await wait(1500); await p.click('[data-go=multiplayer]'); await p.fill('#nick',n); await wait(500); return p; };
const A=await mk('Grazyna'), B=await mk('Janek');
await A.click('[data-act=create-public]'); await A.waitForSelector('.bigcode');
const code=await A.textContent('.bigcode');
await B.fill('#code',code); await B.click('[data-act=join]'); await B.waitForSelector('[data-act=ready]');
await B.click('[data-act=ready]'); await wait(500); await A.screenshot({path:shots+'/09-lobby.png'});
await A.click('[data-act=start]'); await wait(5000);
await B.keyboard.down('a'); await wait(900); await B.keyboard.up('a');
await A.mouse.move(480,200); await A.mouse.down(); await B.mouse.move(480,200); await B.mouse.down(); await wait(8000);
const snap=p=>p.evaluate(()=>{ const s=window.__carp.state; return {t:Math.round(s.t),players:s.players.map(q=>[q.name,Math.round(q.x*10)/10,q.score]),enemies:s.enemies.length,vehicles:s.vehicles.length,kills:s.totalKills}; });
const [a,b]=await Promise.all([snap(A),snap(B)]); console.log('A',JSON.stringify(a)); console.log('B',JSON.stringify(b));
await A.screenshot({path:shots+'/10-mp-host.png'}); await B.screenshot({path:shots+'/11-mp-guest.png'});
await B.close(); await wait(800); console.log('po wyjściu gościa:',(await snap(A)).players.length,'gracz');
server.kill(); await browser.close();
console.log(errors.length?'BŁĘDY:\n'+[...new Set(errors)].slice(0,20).join('\n'):'Brak błędów w konsoli');
