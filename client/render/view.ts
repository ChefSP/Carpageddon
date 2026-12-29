import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ENEMIES, BOSSES, VEHICLES, LEVELS, Z_MAX } from '../../shared/data';
import type { State, Ev } from '../../shared/types';
import { Environment } from './world';
import { Effects } from './fx';
import { makeCarp, makeBoss, makeBike, lookKey, type Look, makeVehicle, makeObstacle, makePickup, makeBar, makeHammers, flashMaterial, type Fish, type Bike, type Truck, type HealthBar, PICKUP_INFO } from './models';

export interface Label { x:number; y:number; text:string; cls:string; }
const V=new THREE.Vector3();

export class GameView {
  renderer:THREE.WebGLRenderer; scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(62,1,.5,400);
  env:Environment; fx:Effects; private composer:EffectComposer; private bloom:UnrealBloomPass; useBloom=true;
  private enemies=new Map<number,Fish&{shadow?:boolean}>(); private lamps=new Map<number,{root:THREE.Mesh}>(); private lampGeo=new THREE.IcosahedronGeometry(.32,1); private lampMats=[0xff4040,0x60ff80,0xffd040].map(c=>new THREE.MeshBasicMaterial({color:c,toneMapped:false})); private vehicles=new Map<number,Truck>(); private players=new Map<number,Bike&{key:string;revive:THREE.Mesh;shield:THREE.Mesh;hammers:THREE.Group;pet?:Fish;lunge?:{x:number;z:number;t:number}}>();
  private pickups=new Map<number,THREE.Object3D>(); private obstacles=new Map<number,THREE.Object3D>(); private hazards=new Map<number,THREE.Mesh>(); private boss?:{id:number;fish:Fish;truck?:Truck};
  private bullets:THREE.InstancedMesh; private bigShots=new Map<number,THREE.Object3D>(); private wrecks:{o:THREE.Object3D;v:THREE.Vector3;spin:THREE.Vector3;life:number}[]=[];
  private laser:THREE.LineSegments; private marker:THREE.Mesh; private camPos=new THREE.Vector3(0,7,-12); private look=new THREE.Vector3(0,1,8); private sun:THREE.DirectionalLight;
  photo?:{yaw:number;pitch:number;dist:number}; menuBike?:Bike; private menuKey=''; private time=0; lookBack=false; shakeScale=1;

  constructor(canvas:HTMLCanvasElement){
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    this.renderer.shadowMap.enabled=true; this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure=1.05;
    const sun=this.sun=new THREE.DirectionalLight(); sun.position.set(-18,30,-6); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
    const c=sun.shadow.camera; c.left=-24;c.right=24;c.top=42;c.bottom=-30;c.near=1;c.far=90; sun.shadow.bias=-.0006; sun.target.position.set(0,0,8);
    const hemi=new THREE.HemisphereLight(); this.scene.add(sun,sun.target,hemi);
    this.env=new Environment(this.scene,sun,hemi); this.fx=new Effects(this.scene); this.env.setLevel(0);
    this.bullets=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({toneMapped:false}),600); this.bullets.frustumCulled=false; this.bullets.count=0; this.bullets.setColorAt(0,new THREE.Color()); this.scene.add(this.bullets);
    this.laser=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(6*40),3)),new THREE.LineBasicMaterial({color:0xff2040,toneMapped:false})); this.laser.frustumCulled=false; this.scene.add(this.laser);
    this.marker=new THREE.Mesh(new THREE.RingGeometry(.3,.42,20),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthTest:false,side:THREE.DoubleSide})); this.marker.renderOrder=20; this.marker.visible=false; this.scene.add(this.marker);
    this.composer=new EffectComposer(this.renderer); this.composer.addPass(new RenderPass(this.scene,this.camera));
    this.bloom=new UnrealBloomPass(new THREE.Vector2(512,512),.55,.45,.88); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    this.resize(); addEventListener('resize',()=>this.resize());
  }
  setQuality(q:string){ this.useBloom=q==='high'; this.renderer.shadowMap.enabled=q!=='low'; this.sun.castShadow=q!=='low'; this.fx.quality=q==='low'?.45:1; this.pixelCap=q==='high'?1.75:q==='medium'?1.25:.85; this.resize();
    this.scene.traverse(o=>{ const m=(o as THREE.Mesh).material; if(m) for(const x of Array.isArray(m)?m:[m]) x.needsUpdate=true; }); }
  private pixelCap=1.75;
  resize(){ const w=innerWidth,h=innerHeight, pr=Math.min(devicePixelRatio,this.pixelCap); this.renderer.setPixelRatio(pr); this.renderer.setSize(w,h); this.composer.setPixelRatio(pr); this.composer.setSize(w,h); this.camera.aspect=w/h; this.camera.updateProjectionMatrix(); }
  project(x:number,y:number,z:number){ V.set(x,y,z).project(this.camera); return {x:(V.x+1)/2*innerWidth, y:(1-V.y)/2*innerHeight, behind:V.z>1}; }

  /** Automatyczne celowanie (telefon): najbliższy cel przed graczem, a przy patrzeniu w tył — za nim. */
  autoAim(s:State,you:number):[number,number,number]|null{
    const p=s.players.find(p=>p.id===you); if(!p) return null;
    let best:[number,number,number]|null=null, bd=1e9; const back=this.lookBack?-1:1;
    const test=(x:number,y:number,z:number,w:number)=>{ const dz=(z-p.z)*back; if(dz>60||dz<-8) return; const d=(Math.hypot(x-p.x,z-p.z)+(dz<0?15:0))*w; if(d<bd){ bd=d; best=[x,y,z]; } };
    for(const e of s.enemies) test(e.x,e.y+.2,e.z,1);
    for(const v of s.vehicles) test(v.x,1.8,v.z,1.6);
    if(s.boss) test(s.boss.x,2.6,s.boss.z,1.3);
    if(best){ this.marker.position.set(...(best as [number,number,number])); this.marker.lookAt(this.camera.position); this.marker.visible=true; }
    return best;
  }

  /** Punkt celowania: asysta na cel blisko kursora, inaczej płaszczyzna na wysokości ryby. */
  aim(mx:number,my:number,s:State):[number,number,number]{
    let best:[number,number,number]|undefined, bd=1;
    const test=(x:number,y:number,z:number,r:number)=>{ const p=this.project(x,y,z); if(p.behind) return; const px=r*innerHeight/(2*Math.tan(this.camera.fov*Math.PI/360)*this.camera.position.distanceTo(V.set(x,y,z))); const d=Math.hypot(p.x-mx,p.y-my)/(px+34); if(d<bd){bd=d;best=[x,y,z];} };
    for(const e of s.enemies) test(e.x,e.y,e.z,ENEMIES[e.type].r);
    if(s.boss) test(s.boss.x,s.boss.y+1,s.boss.z,BOSSES[s.boss.type].r);
    for(const v of s.vehicles) test(v.x,1.8,v.z,1.8);
    for(const o of s.obstacles) if(o.kind==='beczka') test(o.x,.8,o.z,.8);
    if(!best){ const ray=new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(mx/innerWidth*2-1,-(my/innerHeight)*2+1),this.camera); const o=ray.ray.origin,d=ray.ray.direction; let t=(1.3-o.y)/d.y; if(!(t>0)||t>70) t=50; best=[o.x+d.x*t,Math.max(.6,o.y+d.y*t),o.z+d.z*t]; }
    this.marker.position.set(...best); this.marker.lookAt(this.camera.position); this.marker.visible=true;
    return best;
  }

  private sync<T extends {id:number},O>(map:Map<number,O>,list:T[],make:(t:T)=>O,root:(o:O)=>THREE.Object3D,update:(o:O,t:T)=>void){
    const seen=new Set<number>();
    for(const t of list){ seen.add(t.id); let o=map.get(t.id); if(!o){ o=make(t); map.set(t.id,o); this.scene.add(root(o)); } update(o,t); }
    for(const [id,o] of map) if(!seen.has(id)){ this.scene.remove(root(o)); map.delete(id); }
  }

  reset(){
    for(const m of [this.enemies,this.vehicles,this.players,this.lamps] as Map<number,{root:THREE.Object3D}>[]){ for(const o of m.values()) this.scene.remove(o.root); m.clear(); }
    for(const m of [this.pickups,this.obstacles,this.hazards,this.bigShots] as Map<number,THREE.Object3D>[]){ for(const o of m.values()) this.scene.remove(o); m.clear(); }
    if(this.boss){ this.scene.remove(this.boss.fish.root); if(this.boss.truck) this.scene.remove(this.boss.truck.root); this.boss=undefined; }
    for(const w of this.wrecks) this.scene.remove(w.o); this.wrecks=[];
    this.bullets.count=0; this.laser.geometry.setDrawRange(0,0); this.marker.visible=false;
  }

  showMenu(dt:number,bike:number,look:Look,garage:boolean){
    this.time+=dt; this.env.setLevel(0);
    const key=bike+':'+lookKey(look);
    if(key!==this.menuKey||!this.menuBike){ if(this.menuBike) this.scene.remove(this.menuBike.root); this.menuBike=makeBike(bike,look); this.menuKey=key; this.scene.add(this.menuBike.root); }
    const b=this.menuBike.root; b.visible=true; b.position.set(0,0,0); b.rotation.y=garage?this.time*.6:Math.sin(this.time*.3)*.25;
    for(const w of this.menuBike.wheels) w.rotation.x+=dt*(garage?0:14);
    this.env.update(dt,garage?0:14,0); this.fx.update(dt,garage?0:14);
    if(!garage && Math.random()<dt*10) this.fx.puff(.3,.45,-1.4,0xbbbbc4,.12,.8);
    const side=garage?0:1; // w menu motocykl po prawej, żeby nie zasłaniały go przyciski
    this.camPos.lerp(V.set(garage?2.6:4.2,garage?2.3:2,garage?3.6:4.6),1-Math.exp(-dt*3));
    this.camera.position.copy(this.camPos); this.look.lerp(V.set(side*1.7,garage?.9:1.1,0),1-Math.exp(-dt*3)); this.camera.lookAt(this.look);
    this.draw();
  }
  hideMenu(){ const fog=this.scene.fog as THREE.Fog; if(fog){ fog.near=55; fog.far=165; }
    if(this.menuBike) this.menuBike.root.visible=false; this.camPos.set(0,9,-14); this.look.set(0,1,8); }

  renderCine(c:{camera:THREE.PerspectiveCamera;scene:THREE.Scene;update(dt:number):void},dt:number){
    c.camera.aspect=innerWidth/innerHeight; c.camera.updateProjectionMatrix(); c.update(dt); this.renderer.render(c.scene,c.camera);
  }
  /** Świeża klatka do zapisania jako zdjęcie. */
  snapshot(){ this.draw(); return this.renderer.domElement; }
  private draw(){ if(this.useBloom) this.composer.render(); else this.renderer.render(this.scene,this.camera); }

  handleEvents(events:Ev[],s:State){
    const fx=this.fx;
    for(const e of events){
      const x=e.x??0,y=e.y??0,z=e.z??0;
      switch(e.k){
        case 'shot': { fx.sparks(x,y,z,0xffd870,e.a===1?10:3,4,.07); if(e.a===3||e.a===1) fx.puff(x,y,z,0xcccccc,.18,.5); fx.flash(x,y,z,0xffc060,e.a===1||e.a===3?14:6); break; }
        case 'hit': fx.sparks(x,y,z,e.b?0xff40ff:0xfff0a0,e.b?8:3,6); break;
        case 'die': { const d=ENEMIES[e.s as keyof typeof ENEMIES]; fx.blood(x,y,z,d.color,d.scale); fx.puff(x,y,z,d.belly,.3*d.scale,.5); break; }
        case 'vhit': fx.sparks(x+(Math.random()-.5)*2,y+Math.random(),z+(Math.random()-.5)*3,0xffe0a0,3,7); break;
        case 'vexplode': { fx.explosion(x,y+.5,z,7); fx.wreck(x,y,z); fx.shake=Math.min(1,fx.shake+.7);
          const t=e.a?this.vehicles.get(e.a):undefined; if(t){ this.vehicles.delete(e.a!); t.bar.root.visible=false; this.wrecks.push({o:t.root,v:new THREE.Vector3((Math.random()-.5)*8,11,-4),spin:new THREE.Vector3(2+Math.random()*2,Math.random()*3-1.5,(Math.random()-.5)*4),life:1.8}); } break; }
        case 'boom': fx.explosion(x,y,z,e.a||4); fx.shake=Math.min(1,fx.shake+(e.a||4)*.07); break;
        case 'zap': fx.bolt(new THREE.Vector3(x,y,z),new THREE.Vector3(e.a,e.b,e.c)); break;
        case 'spark': fx.sparks(x,y,z,0x80ffe0,8,5); break;
        case 'bite': { fx.sparks(x,y,z,0xff9040,10,5); const o=e.p!==undefined?this.players.get(e.p):undefined; if(o) o.lunge={x,z,t:.25}; break; }
        case 'dash': fx.ring(x,.3,z,3.2,0x60c0ff,.3); fx.flash(x,1,z,0x60b0ff,18); break;
        case 'hurt': fx.sparks(x,y,z,0xff3030,10,6); break;
        case 'crash': fx.sparks(x,y,z,0xffb040,14,8); fx.wreck(x,.3,z,0x9a7a50); break;
        case 'splash': fx.sparks(x,y,z,0x80c0ff,14,6); break;
        case 'slam': fx.ring(x,.25,z,7,0xffe0a0,.4); fx.shake=Math.min(1,fx.shake+.5); for(let i=0;i<8;i++) fx.puff(x+Math.cos(i)*2,.3,z+Math.sin(i)*2,0xd8d0c0,.5,.8); break;
        case 'flop': for(let i=0;i<(e.a?6:2);i++) fx.puff(x,.15,z,0xe8eef4,e.a?.45:.14,.4); break;
        case 'jumpout': fx.sparks(x,y,z,0x80d0ff,16,6,.12); break;
        case 'pickup': { const c=PICKUP_INFO[e.s!]?.c||0xffffff; fx.sparks(x,y,z,c,18,6); fx.ring(x,.3,z,2.5,c,.35); break; }
        case 'revive': fx.ring(x,.3,z,4,0x60ff90,.6); fx.sparks(x,y,z,0x60ff90,30,7); break;
        case 'bossdead': fx.explosion(x,y+1,z,12); fx.explosion(x+3,y,z-2,8); fx.wreck(x,y,z,0xd9a520); fx.shake=1; break;
        case 'heal': fx.sparks(x,y,z,0x40ff80,5,3); break;
        case 'laser': fx.flash(x,2,5,0xff3060,40); fx.shake=Math.min(1,fx.shake+.3); break;
        case 'win': for(let i=0;i<10;i++) fx.explosion((Math.random()-.5)*14,5+Math.random()*5,5+Math.random()*25,4); break;
      }
    }
  }

  render(s:State,you:number,dt:number,firing:boolean){
    this.time+=dt; const t=this.time;
    this.env.setLevel(s.level);
    const me=s.players.find(p=>p.id===you)||s.players[0];
    // ostatnie 6 m przed przednim limitem: asfalt rozpędza się razem z poboczami
    const push=me?.alive?THREE.MathUtils.smoothstep(me.z,Z_MAX-6,Z_MAX-.5):0;
    this.env.update(dt,s.speed,0,push);
    const fog=this.scene.fog as THREE.Fog, misty=s.curses?.includes('mgla'); fog.near=misty?17:55; fog.far=misty?42:165;
    const camQ=this.camera.quaternion;

    this.sync(this.players,s.players,p=>{
      const b=makeBike(p.bike,p);
      const revive=new THREE.Mesh(new THREE.TorusGeometry(1.6,.12,8,32),new THREE.MeshBasicMaterial({color:0x50ff80,toneMapped:false})); revive.rotation.x=Math.PI/2; revive.position.y=.15; b.root.add(revive);
      const shield=new THREE.Mesh(new THREE.IcosahedronGeometry(1.7,1),new THREE.MeshBasicMaterial({color:0x60ffe0,wireframe:true,transparent:true,opacity:.45})); shield.position.y=1; b.root.add(shield);
      const hammers=makeHammers(); b.root.add(hammers);
      return {...b,key:'',revive,shield,hammers};
    },o=>o.root,(o,p)=>{
      o.root.position.set(p.x,p.alive?p.y:.1,p.z);
      o.lean.rotation.z=p.alive?p.vx*.033:1.35; o.lean.rotation.x=-p.vy*.022; o.lean.position.y=p.alive?Math.sin(t*38+p.id)*.008:.1;
      o.root.rotation.y=p.vx*.014;
      for(const w of o.wheels) w.rotation.x+=dt*s.speed*(p.alive?2.2:0);
      const dx=p.aimx-p.x, dz=p.aimz-p.z; o.gun.rotation.order='YXZ'; o.gun.rotation.y=Math.atan2(dx,dz)-o.root.rotation.y; o.gun.rotation.x=-Math.atan2(p.aimy-(p.y+1.5),Math.hypot(dx,dz));
      o.revive.visible=!p.alive; if(!p.alive) o.revive.scale.setScalar(1+Math.sin(t*6)*.08+p.revive*.6);
      if(p.perks.includes('pet')){ // Pomocnik Karpik jedzie obok, przy ugryzieniu doskakuje do celu
        if(!o.pet){ o.pet=makeCarp('zwykly'); o.pet.root.scale.setScalar(.6); o.root.add(o.pet.root); }
        const l=o.lunge, k=l&&l.t>0?Math.sin(Math.PI*(1-l.t/.25)):0; if(l) l.t-=dt;
        const hx=2, hz=-.2;
        o.pet.root.visible=p.alive;
        o.pet.root.position.set(hx+(l?(l.x-p.x-hx)*k:0),.9+Math.abs(Math.sin(t*6+p.id))*.5,hz+(l?(l.z-p.z-hz)*k:0));
        o.pet.root.rotation.y=k&&l?Math.atan2(l.x-p.x-hx,l.z-p.z-hz):0; o.pet.tail.rotation.y=Math.sin(t*14)*.7;
      }
      o.hammers.visible=p.hammer>0&&p.alive; o.hammers.rotation.y+=dt*11;
      o.shield.visible=p.shield>0; o.shield.rotation.y+=dt*2;
      o.lean.visible=!(p.inv>0&&p.alive&&Math.floor(t*14)%2===0);
      if(p.boosting){ for(let i=0;i<8;i++) this.fx.trail(p.x+(Math.random()-.5)*.9,p.y+.3+Math.random()*1.4,p.z-.6-i*.3,i%2?0xff8020:0x60b0ff,.24,.3); }
      else if(p.alive&&Math.random()<dt*14) this.fx.puff(p.x+.3,p.y+.4,p.z-1.4,0xb8b8c0,.1,.6);
      if(p.alive&&p.hp<p.maxHp*.3&&Math.random()<dt*12) this.fx.puff(p.x,p.y+1,p.z,0x333338,.2,.7);
      if(p.quad>0&&Math.random()<dt*20) this.fx.trail(p.x+Math.random()-.5,p.y+Math.random()*2,p.z,0xc060ff,.12,.4);
    });

    this.sync(this.lamps,s.trails||[],l=>({root:new THREE.Mesh(this.lampGeo,this.lampMats[l.id%3])}),o=>o.root,(o,l)=>{
      o.root.position.set(l.x,.35+Math.sin(t*8+l.id)*.08,l.z); o.root.scale.setScalar(Math.min(1,l.t)*(1+Math.sin(t*11+l.id*2)*.2));
    });
    this.sync(this.vehicles,s.vehicles,v=>makeVehicle(v.type,v.id),o=>o.root,(o,v)=>{
      const k=v.hp/v.maxHp;
      o.root.position.set(v.x,Math.abs(Math.sin(t*17+v.id))*.04,v.z);
      o.root.rotation.z=k<.3?Math.sin(t*9+v.id)*.05:Math.sin(t*3+v.id)*.008; o.root.rotation.y=k<.3?Math.sin(t*5)*.06:0;
      for(const w of o.wheels) w.rotation.x+=dt*s.speed*1.6;
      o.doors.forEach((d,i)=>{ const want=v.open>0?(i?-1:1)*1.9:0; d.rotation.y+=(want-d.rotation.y)*Math.min(1,dt*14); });
      o.body.material=v.flash>0?flashMaterial:o.body.userData.mat??(o.body.userData.mat=o.body.material);
      for(const c of o.root.children) if(c.name==='peek'){ c.visible=v.cargo>0; c.rotation.z=Math.sin(t*5+c.position.x*4)*.4; }
      o.bar.fill.scale.x=Math.max(.001,k); o.bar.root.quaternion.copy(camQ);
      const h=VEHICLES[v.type].h;
      if(k<.65&&Math.random()<dt*(1-k)*25) this.fx.puff(v.x+(Math.random()-.5),h,v.z+VEHICLES[v.type].l*.3,k<.3?0x222226:0x88888c,.35,1);
      if(k<.3&&Math.random()<dt*30) this.fx.trail(v.x+(Math.random()-.5)*1.5,h*.7+Math.random(),v.z+Math.random()*2,Math.random()<.5?0xff6010:0xffc020,.3,.3);
    });

    let laserN=0; const lp=this.laser.geometry.attributes.position as THREE.BufferAttribute;
    this.sync(this.enemies,s.enemies,e=>{ const f=makeCarp(e.type) as Fish&{bar?:HealthBar};
      if(e.type==='dzwigar'){ const tir=makeVehicle('ciezarowka',2); tir.bar.root.visible=false; tir.root.position.set(0,-1.3,-10); f.root.add(tir.root);
        const rope=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,4.6),new THREE.MeshBasicMaterial({color:0x6a4a20})); rope.position.set(0,0,-3.6); f.root.add(rope);
        f.bar=makeBar(4,0xffb020); f.root.add(f.bar.root); f.bar.root.position.y=5.4; }
      return f; },o=>o.root,(o,e)=>{
      const bar=(o as Fish&{bar?:HealthBar}).bar; if(bar){ bar.fill.scale.x=Math.max(.001,e.hp/e.maxHp); bar.root.quaternion.copy(o.root.quaternion).invert().multiply(camQ); }
      o.root.position.set(e.x,e.y,e.z);
      const target=s.players.find(p=>p.alive)&&s.players.reduce((a,b)=>Math.hypot(b.x-e.x,b.z-e.z)<Math.hypot(a.x-e.x,a.z-e.z)?b:a);
      if(target) o.root.rotation.y=Math.atan2(target.x-e.x,target.z-e.z);
      o.inner.rotation.x=Math.max(-.8,Math.min(.8,-e.vy*.06)); o.inner.rotation.z=Math.sin(t*9+e.id)*.18;
      o.tail.rotation.y=Math.sin(t*16+e.id*2)*.7; o.fins[0].rotation.z=Math.sin(t*12+e.id)*.6; o.fins[1].rotation.z=-o.fins[0].rotation.z;
      const flash=e.flash>0; o.body.material=flash?flashMaterial:o.body.userData.mat??(o.body.userData.mat=o.body.material);
      if(e.type==='zloty'&&Math.random()<dt*25) this.fx.trail(e.x,e.y,e.z,0xffe060,.14,.6);
      if(e.type==='ninja'&&Math.random()<dt*20) this.fx.trail(e.x,e.y,e.z,0xc02030,.1,.3);
      if(e.type==='snajper'&&e.state===1&&target&&laserN<20){ lp.setXYZ(laserN*2,e.x,e.y,e.z); lp.setXYZ(laserN*2+1,target.x,target.y+1,target.z); laserN++; }
    });
    lp.needsUpdate=true; this.laser.geometry.setDrawRange(0,laserN*2); this.laser.visible=Math.floor(t*20)%3>0;

    // boss + jego gigantyczny transporter na wejściu
    const b=s.boss;
    if(this.boss&&this.boss.id!==b?.id){ this.scene.remove(this.boss.fish.root); if(this.boss.truck) this.scene.remove(this.boss.truck.root); this.boss=undefined; }
    if(b){
      if(!this.boss){ this.boss={id:b.id,fish:makeBoss(b.type)}; this.scene.add(this.boss.fish.root); if(b.intro>1.2){ const tr=makeVehicle('ciezarowka',4); tr.root.scale.setScalar(1.7); tr.bar.root.visible=false; this.boss.truck=tr; this.scene.add(tr.root); } }
      const o=this.boss.fish, tr=this.boss.truck;
      if(tr){ tr.root.position.set(b.x,0,b.z); if(b.intro<=1.2){ this.scene.remove(tr.root); this.boss.truck=undefined; } }
      o.root.visible=b.intro<=1.2;
      o.root.position.set(b.x,b.y,b.z); o.root.rotation.y=me?Math.atan2(me.x-b.x,me.z-b.z):Math.PI;
      if(b.dying>0){ o.root.rotation.y+=t*9; o.inner.rotation.z=Math.sin(t*30)*.3; }
      else { o.inner.rotation.x=Math.max(-.5,Math.min(.5,-b.vy*.03)); o.inner.rotation.z=Math.sin(t*3)*.09; }
      o.tail.rotation.y=Math.sin(t*(7+b.phase*3))*.6; o.fins[0].rotation.z=Math.sin(t*6)*.5; o.fins[1].rotation.z=-o.fins[0].rotation.z;
      const base=o.body.userData.mat??(o.body.userData.mat=o.body.material);
      if(!o.flashMat){ o.flashMat=(base as THREE.MeshStandardMaterial).clone(); o.flashMat.emissive.set(0x6a2a20); }
      o.body.material=b.flash>0&&Math.floor(t*30)%2?o.flashMat:base;
      if(b.phase>0&&Math.random()<dt*b.phase*14) this.fx.puff(b.x+(Math.random()-.5)*3,b.y+2,b.z+(Math.random()-.5)*3,b.phase>1?0xff5030:0x777788,.35,.8);
    }

    this.sync(this.obstacles,s.obstacles,o=>makeObstacle(o.kind),o=>o,(o,d)=>{ o.position.set(d.x,0,d.z); if(d.kind==='beczka'&&d.z<60&&s.boss) o.rotation.x-=dt*6; });
    this.sync(this.pickups,s.pickups,p=>makePickup(p.kind),o=>o,(o,p)=>{ o.position.set(p.x,1+Math.sin(t*4+p.id)*.18,p.z); o.rotation.y=t*2.5; o.visible=p.t<9||Math.floor(t*10)%2===0; });

    this.sync(this.hazards,s.hazards,h=>{
      const g=h.kind==='beam'?new THREE.PlaneGeometry(h.r*2,44):h.kind==='ring'?new THREE.RingGeometry(.93,1,64):new THREE.CircleGeometry(h.r,28);
      const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff2a30,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false})); m.rotation.x=-Math.PI/2; return m;
    },o=>o,(o,h)=>{
      const mm=o.material as THREE.MeshBasicMaterial, live=h.t>=h.warn, k=live?(h.t-h.warn)/h.dur:h.t/(h.warn||1);
      o.position.set(h.x,.08,h.kind==='beam'?3:h.z);
      if(h.kind==='ring'){ o.scale.setScalar(live?Math.max(.5,k*h.r):2+Math.sin(t*20)*.3); mm.color.set(0xffd060); mm.opacity=live?1-k*.6:.8; o.position.y=.35; }
      else { mm.color.set(live&&h.dur>.1?0xffb0c0:0xff2a30); mm.opacity=live?(h.kind==='beam'&&h.dur>.1?.9:.5*(1-k)):.18+k*.3+Math.sin(t*25)*.06; }
      if(h.kind==='beam'&&live&&h.dur>.1) for(let i=0;i<3;i++) this.fx.trail(h.x,.3+Math.random()*1.6,Math.random()*32-12,0xff4080,.35,.12);
      if(h.kind==='circle'&&!live&&Math.random()<dt*14) this.fx.trail(h.x,(1-k)*9+.5,h.z,0xff8040,.3,.1);
    });

    // pociski
    const m=new THREE.Matrix4(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), pos=new THREE.Vector3(), Z=new THREE.Vector3(0,0,1), col=new THREE.Color();
    let n=0; const big:typeof s.bullets=[];
    for(const bl of s.bullets){
      if(bl.kind!=='b'&&bl.kind!=='crit'){ big.push(bl); continue; }
      if(n>=600) break;
      q.setFromUnitVectors(Z,V.set(bl.vx,bl.vy,bl.vz).normalize()); const c=bl.kind==='crit';
      m.compose(pos.set(bl.x,bl.y,bl.z),q,sc.set(c?.16:.08,c?.16:.08,c?1.8:1.2)); this.bullets.setMatrixAt(n,m); this.bullets.setColorAt(n,col.set(c?0xff50d0:bl.color||0xffe08a)); n++;
    }
    this.bullets.count=n; this.bullets.instanceMatrix.needsUpdate=true; if(this.bullets.instanceColor) this.bullets.instanceColor.needsUpdate=true;
    this.sync(this.bigShots,big,bl=>{
      if(bl.kind==='kapec'){ const g=new THREE.Group(); const sole=new THREE.Mesh(new THREE.BoxGeometry(.6,.2,1.3),new THREE.MeshStandardMaterial({color:0x8a5a2a})); const strap=new THREE.Mesh(new THREE.BoxGeometry(.66,.3,.45),new THREE.MeshStandardMaterial({color:0x2a5ac8})); strap.position.set(0,.2,.2); g.add(sole,strap); return g; }
      if(bl.kind==='korona') return new THREE.Mesh(new THREE.TorusGeometry(.55,.16,6,7).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:0xffd030,toneMapped:false}));
      const c=bl.kind==='rocket'?0xff6020:bl.kind==='bombka'?0xff2a55:bl.kind==='luska'?0xd0d8e0:0x90ff50;
      const o=new THREE.Mesh(bl.kind==='rocket'?new THREE.ConeGeometry(.22,1,8).rotateX(Math.PI/2):new THREE.IcosahedronGeometry(bl.kind==='bombka'?.42:bl.kind==='luska'?.22:.36,1),new THREE.MeshBasicMaterial({color:c,toneMapped:false}));
      return o;
    },o=>o,(o,bl)=>{ o.position.set(bl.x,bl.y,bl.z); if(bl.kind==='rocket'){ o.lookAt(bl.x+bl.vx,bl.y+bl.vy,bl.z+bl.vz); this.fx.puff(bl.x,bl.y,bl.z,0xbbbbbb,.18,.5); this.fx.trail(bl.x,bl.y,bl.z,0xffa030,.25); } else { o.rotation.x+=dt*9; o.rotation.y+=dt*7; this.fx.trail(bl.x,bl.y,bl.z,bl.kind==='bombka'?0xffd040:bl.kind==='kapec'?0xc0a080:0x70e040,.14,.2); } });

    this.wrecks=this.wrecks.filter(w=>{ w.life-=dt; w.v.y-=24*dt; w.o.position.addScaledVector(w.v,dt); w.o.position.z-=s.speed*.5*dt; w.o.rotation.x+=w.spin.x*dt; w.o.rotation.y+=w.spin.y*dt; w.o.rotation.z+=w.spin.z*dt; if(w.o.position.y<0){ w.o.position.y=0; w.v.y*=-.3; } if(Math.random()<dt*30) this.fx.puff(w.o.position.x,w.o.position.y+2,w.o.position.z,0x222226,.6,1); if(w.life>0&&w.o.position.z>-65) return true; this.fx.explosion(w.o.position.x,w.o.position.y+1,w.o.position.z,4); this.scene.remove(w.o); return false; });

    this.fx.update(dt,s.speed);
    if(me){
      const boost=me.boosting?1:0, back=this.lookBack?-1:1;
      const wide=s.boss?1.5:0;
      this.camPos.lerp(V.set(me.x*.62,8.6+wide,me.z-back*(11.5+wide+boost)),1-Math.exp(-dt*(this.lookBack?14:7)));
      this.look.lerp(V.set(me.x*.75,.6,me.z+back*8),1-Math.exp(-dt*(this.lookBack?14:8)));
      const fov=62+boost*9+push*4+s.gas*8;
      // smugi wiatru przy pełnym gazie
      if(s.gas>.4&&Math.random()<s.gas*dt*60){ const side=Math.random()<.5?-1:1; this.fx.trail(me.x+side*(2+Math.random()*5),.5+Math.random()*4,me.z+8+Math.random()*14,0xdff4ff,.09,.35); } if(Math.abs(this.camera.fov-fov)>.1){ this.camera.fov+=(fov-this.camera.fov)*Math.min(1,dt*5); this.camera.updateProjectionMatrix(); }
    }
    this.camera.position.copy(this.camPos); const sh=this.fx.shake**2*.7*this.shakeScale; this.camera.position.x+=(Math.random()-.5)*sh; this.camera.position.y+=(Math.random()-.5)*sh;
    this.camera.lookAt(this.look);
    if(this.photo&&me){ const ph=this.photo, flat=Math.cos(ph.pitch)*ph.dist;
      this.camera.position.set(me.x+Math.sin(ph.yaw)*flat,me.y+1.2+Math.sin(ph.pitch)*ph.dist,me.z-Math.cos(ph.yaw)*flat); this.camera.lookAt(me.x,me.y+1.2,me.z); this.marker.visible=false; }
    this.draw();
    void firing; void LEVELS; void makeBar;
  }
}
