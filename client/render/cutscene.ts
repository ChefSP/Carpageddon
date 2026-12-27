// Finał: karpie wracają do wanny, na stole pierogi, świeci pierwsza gwiazdka. Wigilia uratowana.
import * as THREE from 'three';
import { makeCarp, makeBike, type Look } from './models';
import { box, ball, cyl, cone, torus, cached, mesh, glowMat, type Part } from './build';
import type { EnemyType } from '../../shared/data';

export const CINE_LEN=17;
const CAPTIONS:[number,string][]=[[0,'Droga ucichła. Z pobocza zbierają się niedobitki…'],[3.2,'…i wracają tam, gdzie ich miejsce: do wanny. 🛁'],[6.8,'Nawet Karp Dźwigar. (Pas został przy wannie.)'],[9.6,'Pierwsza gwiazdka świeci, pierogi na stole. WIGILIA URATOWANA! 🎄'],[13.6,'C.D.N. Rysiu z Lubasza jeszcze nie powiedział ostatniego słowa.']];
const ease=(k:number)=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); };
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);

function person(c:number,hair:number):THREE.Group{
  const g=new THREE.Group(); g.add(mesh(cached('cine-p'+c,()=>[cyl(c,[0,.75,0],.42,1.5),ball(0xf0c8a0,[0,1.85,0],.36),ball(hair,[0,2.05,.06],[.38,.24,.38]),ball(0x222228,[-.12,1.9,-.33],.05),ball(0x222228,[.12,1.9,-.33],.05),torus(0x8a2020,[0,1.75,-.32],[.1,.1,.1])])));
  for(const s of [-1,1]){ const arm=mesh(cached('cine-a'+c,()=>[cyl(c,[0,.35,0],.11,.7),ball(0xf0c8a0,[0,.74,0],.13)])); arm.position.set(s*.42,1.25,0); arm.rotation.z=-s*.6; arm.name='arm'; g.add(arm); }
  return g;
}

export class Cutscene {
  scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(50,1,.1,60); t=0; splash=false; private real=0; private voiceLeft=0;
  get index(){ let n=0; for(const [at] of CAPTIONS) if(this.t>=at) n++; return n; }
  /** Zatrzymuje fabułę na tym podpisie, dopóki gra nagranie. */
  hold(seconds:number){ this.voiceLeft=seconds?seconds+.3:0; }
  private carps:{root:THREE.Group;tail:THREE.Object3D;from:THREE.Vector3;to:THREE.Vector3;at:number;s:number}[]=[];
  private drops:{o:THREE.Mesh;v:THREE.Vector3;life:number}[]=[]; private people:THREE.Group[]=[]; private star:THREE.Group; private snow:THREE.Points; private boss:THREE.Group; private dropMat=new THREE.MeshBasicMaterial({color:0x9fe8ff}); private dropGeo=new THREE.SphereGeometry(.07,6,4);
  constructor(bikeKind:number,look:Look){
    const S=this.scene; S.background=new THREE.Color(0x140e1c);
    S.add(new THREE.HemisphereLight(0xfff0e0,0x3a2030,1.5)); const d=new THREE.DirectionalLight(0xffd8a0,1.6); d.position.set(-3,6,-5); S.add(d);
    const room:Part[]=[box(0x7a5034,[0,-.1,0],[18,.2,11]),box(0x8c2f36,[0,4,4.6],[18,8,.2]),box(0xc9a060,[0,.3,4.45],[18,.6,.1]),box(0x2a4a70,[0,.02,-.6],[7,.02,4]),
      // okno
      box(0xf4efe0,[0,3.9,4.45],[3.4,2.8,.12]),box(0x0a1438,[0,3.9,4.37],[3,2.4,.06]),box(0xf4efe0,[0,3.9,4.33],[.12,2.4,.04]),box(0xf4efe0,[0,3.9,4.33],[3,.12,.04]),
      // wanna
      box(0xf2f6fa,[3.2,.35,0],[3.6,.25,2.2]),box(0xf2f6fa,[3.2,.95,1.05],[3.6,1.1,.18]),box(0xf2f6fa,[3.2,.95,-1.05],[3.6,1.1,.18]),box(0xf2f6fa,[1.45,.95,0],[.18,1.1,2.2]),box(0xf2f6fa,[4.95,.95,0],[.18,1.1,2.2]),
      ...[1.7,4.7].flatMap(x=>[-.8,.8].map(z=>ball(0xd8b040,[x,.16,z],.18))),cyl(0xd8b040,[4.9,1.8,.4],.07,.7),cyl(0xd8b040,[4.65,2.15,.4],.06,.55,[0,0,Math.PI/2]),
      // stół
      box(0xfaf6ee,[-3.4,1.15,.2],[3.4,.14,1.8]),box(0xb02a2a,[-3.4,1.23,.2],[.7,.02,1.82]),...[-4.9,-1.9].flatMap(x=>[-.5,.9].map(z=>cyl(0x5a3820,[x,.55,z],.09,1.1))),
      ...[-4.3,-3.4,-2.5].map((x,i)=>cyl(0xd8dce8,[x,1.26,i===1?.45:-.15],.38,.05)),...Array.from({length:14},(_,i)=>ball(0xf0dca0,[[-4.3,-3.4,-2.5][i%3]+Math.sin(i*2.4)*.18,1.34+(i>8?.08:0),(i%3===1?.45:-.15)+Math.cos(i*1.7)*.16],[.13,.07,.09])),
      cyl(0x8a1830,[-3.9,1.5,.7],.16,.55),cyl(0xf4efe0,[-2.8,1.45,.7],.05,.45),
      // choinka
      cyl(0x4a3020,[-6,.4,3],.25,.8),cone(0x1f5a30,[-6,1.7,3],1.5,2.2),cone(0x27683a,[-6,2.9,3],1.15,1.9),cone(0x2f7644,[-6,4,3],.8,1.6),
      box(0xd83040,[-5.2,.3,2],[.6,.6,.6]),box(0x3070d0,[-6.6,.25,1.8],[.8,.5,.5]),box(0x40a860,[-4.6,.2,2.8],[.4,.4,.4])];
    S.add(mesh(cached('cine-room',()=>room)));
    const lights:Part[]=Array.from({length:26},(_,i)=>{ const k=i/26, a=i*2.4, r=1.4*(1-k*.8); return ball([0xff3040,0xffd030,0x40c0ff,0x50ff70][i%4],[-6+Math.cos(a)*r,1+k*3.7,3+Math.sin(a)*r],.09); });
    S.add(mesh(cached('cine-lights',()=>[...lights,ball(0xffe060,[-6,4.95,3],.22),ball(0xffd070,[-2.8,1.76,.7],[.07,.14,.07])]),glowMat,false));
    const water=new THREE.Mesh(new THREE.BoxGeometry(3.4,.08,2),new THREE.MeshStandardMaterial({color:0x58c8e8,transparent:true,opacity:.72,roughness:.15})); water.position.set(3.2,1.2,0); S.add(water);
    this.star=new THREE.Group(); for(let i=0;i<4;i++){ const m=new THREE.Mesh(new THREE.BoxGeometry(i<2?.7:.42,.06,.02),new THREE.MeshBasicMaterial({color:0xfff6b0,toneMapped:false})); m.rotation.z=i*Math.PI/4+(i===1?Math.PI/4:0); if(i===1) m.rotation.z=Math.PI/2; if(i===2) m.rotation.z=Math.PI/4; if(i===3) m.rotation.z=-Math.PI/4; this.star.add(m); } this.star.position.set(.7,4.5,4.28); S.add(this.star);
    // domownicy i motocyklista ze swoją maszyną
    [[-4.4,1.6,0x2a6a4a,0x8a8a8a],[-2.9,1.7,0x8a3a6a,0x5a3018],[-1.5,1.3,0x3a5a9a,0xd8a030]].forEach(([x,z,c,h])=>{ const p=person(c,h); p.position.set(x,0,z); S.add(p); this.people.push(p); });
    const hero=person(0x24242c,0xd82020); hero.position.set(1,0,1.2); S.add(hero); this.people.push(hero);
    const bike=makeBike(bikeKind,look); bike.root.position.set(.2,0,3.2); bike.root.rotation.y=Math.PI/2; bike.root.scale.setScalar(.75); S.add(bike.root);
    const types:EnemyType[]=['zwykly','ninja','zwykly','samobojca','karpik','snajper','zloty','ninja','zwykly','dzwigar'];
    types.forEach((type,i)=>{ const f=makeCarp(type), big=type==='dzwigar'; const s=big?.3:.55; f.root.scale.setScalar(s);
      const from=V(i%2?9:-1,big?6:2+((i*7)%4),-3+((i*5)%6)), to=V(2+((i*13)%25)/10,big?1.5:1.15,-.6+((i*7)%12)/10);
      S.add(f.root); f.root.visible=false; this.carps.push({root:f.root,tail:f.tail,from,to,at:big?6.8:1.4+i*.55,s}); });
    const boss=makeCarp('zwykly'); boss.root.scale.setScalar(.9); boss.root.position.set(3.2,.2,0); boss.root.rotation.set(-1.25,0,0); this.boss=boss.root; this.boss.visible=false;
    this.boss.add(mesh(cached('cine-crown',()=>[torus(0xffd030,[0,.75,.75],[.35,.35,.5],[Math.PI/2,0,0]),...[0,1,2,3].map(i=>cone(0xffd030,[Math.cos(i*1.57)*.35,1,.75+Math.sin(i*1.57)*.35],.09,.4))]))); S.add(this.boss);
    const n=260, pos=new Float32Array(n*3); for(let i=0;i<n;i++){ pos[i*3]=(Math.random()-.5)*2.8; pos[i*3+1]=2.8+Math.random()*2.2; pos[i*3+2]=4.3; }
    const g=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pos,3)); this.snow=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:.05})); this.snow.frustumCulled=false; S.add(this.snow);
  }
  get caption(){ let s=''; for(const [at,text] of CAPTIONS) if(this.t>=at) s=text; return s; }
  get done(){ return this.t>=CINE_LEN; }
  private splashAt(p:THREE.Vector3,n:number){ this.splash=true; for(let i=0;i<n;i++){ const o=new THREE.Mesh(this.dropGeo,this.dropMat); o.position.copy(p); this.scene.add(o); this.drops.push({o,v:V((Math.random()-.5)*3,2+Math.random()*3,(Math.random()-.5)*2),life:1}); } }
  update(dt:number){
    this.real+=dt; this.voiceLeft-=dt;
    const next=CAPTIONS[this.index]?.[0]??CINE_LEN;
    const prev=this.t, t=this.t=this.voiceLeft>0?Math.max(prev,Math.min(prev+dt,next-.01)):prev+dt, now=this.real; this.splash=false;
    for(const [i,c] of this.carps.entries()){
      const k=(t-c.at)/1.1; if(k<0) continue; c.root.visible=true;
      if(k<1){ c.root.position.lerpVectors(c.from,c.to,k); c.root.position.y+=Math.sin(k*Math.PI)*2.6; c.root.rotation.set((k-.5)*2.4,c.to.x>c.from.x?Math.PI/2:-Math.PI/2,0); }
      else { c.root.position.set(c.to.x,c.to.y+Math.sin(now*3+i)*.08,c.to.z); c.root.rotation.set(-.35,i*1.7+Math.sin(now+i)*.3,0); if((prev-c.at)/1.1<1) this.splashAt(c.to,c.s<.5?60:14); }
      c.tail.rotation.y=Math.sin(now*12+i)*.5;
    }
    for(let i=this.drops.length-1;i>=0;i--){ const d=this.drops[i]; d.v.y-=9*dt; d.o.position.addScaledVector(d.v,dt); if((d.life-=dt)<=0){ this.scene.remove(d.o); this.drops.splice(i,1); } }
    const happy=ease((t-9.6)/.6);
    this.people.forEach((p,i)=>{ p.position.y=Math.abs(Math.sin(now*5+i*1.3))*.35*happy; for(const a of p.children) if(a.name==='arm'){ const s=Math.sign(a.position.x); a.rotation.z=-s*(.6+happy*(-.2+Math.sin(now*8+i)*.3)); a.rotation.x=0; } });
    this.star.scale.setScalar(ease((t-9.4)/.5)*(1+Math.sin(now*4)*.15)); this.star.rotation.z=now*.3;
    const a=this.snow.geometry.attributes.position as THREE.BufferAttribute; for(let i=0;i<a.count;i++){ let y=a.getY(i)-dt*.4; if(y<2.8) y+=2.2; a.setY(i,y); } a.needsUpdate=true;
    // tuż przed końcem: ktoś w koronie wynurza się z wanny…
    if(t>14){ this.boss.visible=true; this.boss.position.y=.4+ease((t-14)/1.4)*1.6; }
    // kamera: wanna → cały pokój → zbliżenie na wannę
    const asp=this.camera.aspect, wide=Math.max(1,1.5/asp); // na wąskim ekranie odsuwamy kamerę
    const A=ease((t-8.6)/2), B=ease((t-13.4)/2);
    const pos=V(2.2,3.6,-6.5).lerp(V(-.6,3.8,-9.6),A).lerp(V(3.1,3,-4.6),B), look=V(2.8,1.6,0).lerp(V(-.8,2,1),A).lerp(V(3.2,1.8,0),B);
    this.camera.position.copy(look).add(pos.sub(look).multiplyScalar(wide)); this.camera.lookAt(look);
  }
  dispose(){ this.dropGeo.dispose(); this.dropMat.dispose(); (this.snow.material as THREE.Material).dispose(); this.snow.geometry.dispose(); }
}
