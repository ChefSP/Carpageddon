// Zrzuty z samego środka walki: przewijamy symulację solo i dopiero potem fotografujemy.
import { chromium } from 'playwright';
import path from 'node:path';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1280,height:720}}); const errors=[]; p.on('pageerror',e=>errors.push(e.message));
await p.goto('file://'+path.resolve('dist/carpageddon-solo.html')); await p.waitForTimeout(1500);
await p.click('[data-go=play]'); await p.click('[data-act=solo]'); await p.waitForTimeout(500);
for(const [name,level,boss,secs] of [['a-wies',0,false,9],['b-miasto',2,false,11],['c-bagna',4,false,12],['d-mega',1,true,11],['e-janusz',3,true,13],['f-karpator',5,true,12],['g-krol',6,true,16],['h-autostrada',1,false,10]]){
  await p.evaluate(([level,boss,secs])=>{ const se=window.__carp.session, w=se.w, s=w.s; Object.assign(s,{level,wave:boss?3:1,waveNum:boss?3:6,phase:'intro',phaseT:.1,enemies:[],vehicles:[],obstacles:[],bullets:[],hazards:[],pickups:[],boss:null}); w.queue=[]; w.loose=[]; const me=s.players[0]; me.x=0; me.z=0;
    const inp={seq:0,sx:0,sz:0,boost:false,jump:false,fire:false,reload:false,bomb:false,horn:false,weapon:0,ax:0,ay:2,az:20};
    for(let i=0;i<secs*5;i++){ me.inv=9; me.offer=[]; const t=s.enemies[0]; if(t&&i>secs*5-6){ inp.fire=true; inp.ax=t.x; inp.ay=t.y; inp.az=t.z; } se.update(inp,.2); } me.inv=0; me.hp=me.maxHp; },[level,boss,secs]);
  await p.mouse.move(640,250); await p.mouse.down(); await p.waitForTimeout(1800); await p.screenshot({path:`tests/shots/${name}.png`}); await p.mouse.up();
}
console.log(errors.length?errors:'bez błędów'); await browser.close();
