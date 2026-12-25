// Bot gra całą kampanię bez grafiki — sprawdza, że nic się nie wywala i że każdy boss da się przejść.
import { createWorld, addPlayer } from '../shared/sim/core';
import { step, choosePerk } from '../shared/sim/step';
import { emptyInput, type Input } from '../shared/types';

function run(mode:'campaign'|'endless'|'bossrush', god:boolean, players=1, maxT=2400){
  const w=createWorld(mode,0,1234);
  for(let i=0;i<players;i++) addPlayer(w,i+1,{name:'Bot'+i,bike:3,color:0,upgrades:{damage:3,mag:3,armor:3},weapons:[2,3,4,5]});
  const inputs=new Map<number,Input>(); let lastWave=0, maxEnt=0, events=0;
  const dt=1/60;
  for(let n=0;n<maxT*60 && w.s.phase!=='over' && w.s.phase!=='win';n++){
    for(const p of w.s.players){
      if(god){ p.hp=p.maxHp; for(let i=0;i<6;i++) if(i) p.res[i]=999; }
      const i=emptyInput();
      const t=w.s.boss&&w.s.boss.intro<=0?{x:w.s.boss.x,y:w.s.boss.y,z:w.s.boss.z}: w.s.enemies[0]??(w.s.vehicles[0]?{x:w.s.vehicles[0].x,y:1.5,z:w.s.vehicles[0].z}:undefined);
      if(t){ i.ax=t.x;i.ay=t.y;i.az=t.z; i.fire=true; }
      i.weapon=[4,2,5,0].find(k=>p.res[k]>0||p.mag[k]>0)!;
      i.sx=Math.sin(n/90+p.id); i.sz=Math.sin(n/130)*.5; i.jump=n%80===0; i.bomb=n%600===0;
      inputs.set(p.id,i);
      if(p.offer.length) choosePerk(w,p.id,p.offer[0]);
    }
    step(w,inputs,dt);
    events+=w.events.length; w.events.length=0;
    maxEnt=Math.max(maxEnt,w.s.enemies.length+w.s.bullets.length);
    for(const p of w.s.players) if(![p.x,p.y,p.z,p.hp,p.score].every(Number.isFinite)) throw new Error('NaN u gracza');
    for(const e of w.s.enemies) if(!Number.isFinite(e.x+e.y+e.z)) throw new Error('NaN u karpia '+e.type);
    if(w.s.waveNum!==lastWave){ lastWave=w.s.waveNum; if(process.env.V) console.log(`  t=${w.s.t.toFixed(0)} wave=${lastWave} level=${w.s.level} kills=${w.s.totalKills}`); }
  }
  console.log(`${mode} god=${god} players=${players}: phase=${w.s.phase} t=${w.s.t.toFixed(0)}s level=${w.s.level} wave=${w.s.waveNum} kills=${w.s.totalKills} score=${w.s.players[0].score} maxEnt=${maxEnt} events=${events}`);
  return w;
}
const a=run('campaign',true,1);
if(a.s.phase!=='win') throw new Error('Kampanii nie da się ukończyć');
if(run('bossrush',true,2).s.phase!=='win') throw new Error('Boss rush nie kończy się');
run('endless',true,4,500);
run('campaign',false,1,600);
console.log('SIM OK');
