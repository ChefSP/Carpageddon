import { chromium } from 'playwright';
import path from 'node:path';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1280,height:720}}); const errors=[]; p.on('pageerror',e=>errors.push(e.message));
await p.goto('file://'+path.resolve('dist/carpageddon-solo.html')); await p.waitForTimeout(1500);
const shot=n=>p.screenshot({path:`tests/shots/${n}.png`});
for(const s of ['upgrades','settings','leaderboard','multiplayer']){ await p.click(`[data-go=${s}]`); await p.waitForTimeout(1200); await shot('s-'+s); await p.click('[data-go=main]'); }
await p.click('[data-go=play]'); await p.click('[data-act=solo]'); await p.waitForTimeout(800);
await p.evaluate(()=>{ const w=window.__carp.session.w,s=w.s; s.phase='wave'; s.wave=1; s.waveNum=1; w.queue=[]; w.loose=[]; });
await p.waitForTimeout(2500); await shot('s-perks');
await p.keyboard.press('1'); await p.waitForTimeout(800);
console.log('perk:',await p.evaluate(()=>window.__carp.state.players[0].perks));
await p.evaluate(()=>{ const s=window.__carp.session.w.s; const me=s.players[0]; me.score=4321; me.scales=55; me.hp=0; me.alive=false; });
await p.waitForTimeout(4000); await shot('s-over');
await p.click('[data-act=again]'); await p.waitForTimeout(1000);
console.log('po restarcie:',await p.evaluate(()=>[window.__carp.state.phase, JSON.parse(localStorage.getItem('carpageddon.save.v1')).scales]));
console.log(errors.length?errors:'bez błędów'); await browser.close();
