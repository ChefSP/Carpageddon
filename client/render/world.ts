// Sceneria: droga, pobocza i rekwizyty zapętlane wokół gracza.
import * as THREE from 'three';
import { LEVELS, ROAD_HALF } from '../../shared/data';
import { box, ball, rock, cyl, cone, torus, cached, mesh, mat, glowMat, textTexture, type Part } from './build';

interface Prop { o:THREE.Object3D; span:number; }
// Sceneria i droga sięgają daleko w obie strony, żeby przy patrzeniu w tył nie było widać końca świata.
const Z0=-200, SPAN=400, ROAD_LEN=520, TILE=10.4;

const spruce=(snow:boolean):Part[]=>[cyl(0x4a3020,[0,.6,0],.25,1.2),cone(0x1f4a2c,[0,2,0],1.5,2.2),cone(0x25552f,[0,3.2,0],1.2,1.9),cone(0x2b6036,[0,4.3,0],.85,1.6),...(snow?[cone(0xf4f8ff,[0,4.85,0],.45,.7),cone(0xe8f0fa,[0,3.95,0],.6,.3),cone(0xe8f0fa,[0,2.85,0],.85,.3)]:[])];
const lights=(h:number):Part[]=>{ const p:Part[]=[]; const cs=[0xff3040,0xffd030,0x40c0ff,0x50ff70]; for(let i=0;i<16;i++){ const k=i/16, a=i*2.3, r=1.35*(1-k*.75); p.push(ball(cs[i%4],[Math.cos(a)*r,1.3+k*h,Math.sin(a)*r],.09)); } return p; };
function house(i:number):{body:Part[];glow:Part[]}{
  const wall=[0xe8dcc0,0xc46a4a,0x8fb0c8,0xd8c070][i%4];
  return {body:[box(wall,[0,1.4,0],[4,2.8,3.4]),cone(0x9a3b2a,[0,3.7,0],3.2,1.9,[0,Math.PI/4,0]),cone(0xf4f8ff,[0,4.25,0],2.0,1.0,[0,Math.PI/4,0]),box(0x6a4a30,[0,.85,1.72],[.9,1.7,.08]),box(0x8a5a40,[1.2,3.9,0],[.45,1.2,.45])],
    glow:[box(0xffd880,[1.3,1.6,1.73],[.8,.8,.04]),box(0xffd880,[-1.3,1.6,1.73],[.8,.8,.04]),box(0xffd880,[2.02,1.6,0],[.04,.8,.9]),box(0xffd880,[-2.02,1.6,0],[.04,.8,.9])]};
}
function group(key:string,body:Part[],glow?:Part[]){ const g=new THREE.Group(); g.add(mesh(cached(key,()=>body))); if(glow?.length) g.add(mesh(cached(key+':g',()=>glow),glowMat,false)); return g; }

const BILLBOARDS=[['KARP W GALARECIE','już 12 km stąd'],['ZGUBIŁEŚ KARPIA?','Zadzwoń: 600-CHLUP'],['BAR „POD OŚCIĄ”','czynne do pierwszej gwiazdki'],['CHRZAN ZENONA','piecze od 1974'],['JANUSZ NA SOŁTYSA','Wąsy, którym ufasz'],['WYMIANA WANIEN','szybko i dyskretnie'],['UWAGA','LATAJĄCE RYBY']];
const bbCache:THREE.Material[]=[];
function billboard(i:number){
  const k=i%BILLBOARDS.length; bbCache[k]??=new THREE.MeshBasicMaterial({map:textTexture(BILLBOARDS[k],['#ffd23f','#2ec4b6','#f45b69','#f4efe0'][k%4],'#1a1a22')});
  const g=group('bbpost',[cyl(0x666a72,[-2.2,2,0],.16,4),cyl(0x666a72,[2.2,2,0],.16,4),box(0x3a3d44,[0,5.2,0],[6.4,3.3,.2])]);
  const p=new THREE.Mesh(new THREE.PlaneGeometry(6,3),bbCache[k]); p.position.set(0,5.2,-.12); p.rotation.y=Math.PI; g.add(p); return g;
}

function makeProp(theme:string,i:number):{o:THREE.Object3D;x:number}{
  const r=(n:number)=>{ const v=Math.sin(i*91.7+n*13.3)*43758.5453; return v-Math.floor(v); };
  switch(theme){
    case 'village': {
      const k=i%9;
      if(k<2){ const h=house(i%4); const o=group('house'+i%4,h.body,h.glow); o.rotation.y=Math.PI/2; return {o,x:15+r(1)*5}; }
      if(k===2) return {o:group('snowman',[ball(0xf8fbff,[0,.7,0],.75),ball(0xf8fbff,[0,1.7,0],.52),ball(0xf8fbff,[0,2.4,0],.34),cone(0xff7a10,[0,2.4,-.45],.08,.35,[-Math.PI/2,0,0]),cyl(0x222228,[0,2.85,0],.24,.4),cyl(0x222228,[0,2.66,0],.4,.05)]),x:11+r(1)*3};
      if(k===3) return {o:group('fence',[box(0x7a5432,[0,.7,0],[.12,.12,8]),box(0x7a5432,[0,.35,0],[.12,.12,8]),...[-3.6,-1.8,0,1.8,3.6].map(z=>box(0x6a4628,[0,.5,z],[.18,1,.18]))]),x:10.3};
      if(k===4&&i%27===4) return {o:group('church',[box(0xf0e8d8,[0,2.5,0],[5,5,8]),cone(0x7a3020,[0,6.4,0],4.4,2.8,[0,Math.PI/4,0]),box(0xf0e8d8,[0,5,5],[2.6,10,2.6]),cone(0x2f4a5a,[0,12,5],2,4,[0,Math.PI/4,0]),box(0xffd040,[0,14.6,5],[.15,1.2,.15]),box(0xffd040,[0,14.8,5],[.7,.15,.15])],[box(0xffe0a0,[0,7.5,3.68],[.8,1.4,.06])]),x:22};
      return {o:group('spr-s',spruce(true)),x:11+r(2)*18};
    }
    case 'highway': {
      if(i%13===0) return {o:billboard(Math.floor(i/13)),x:14};
      if(i%23===7) return {o:group('gantry',[box(0x8a9098,[-10.5,3.5,0],[.5,7,.5]),box(0x8a9098,[10.5,3.5,0],[.5,7,.5]),box(0x8a9098,[0,7,0],[21.5,.4,.4]),box(0x1f6b3a,[4,6.1,0],[6,1.6,.15]),box(0x1f6b3a,[-4,6.1,0],[6,1.6,.15]),box(0xffffff,[4,6.3,-.1],[4.5,.2,.02]),box(0xffffff,[-4,6.3,-.1],[4.5,.2,.02])]),x:0};
      if(i%3===0) return {o:group('lamp',[cyl(0x6a707a,[0,3.2,0],.12,6.4),box(0x6a707a,[-.8,6.4,0],[1.8,.12,.12])],[box(0xfff0c0,[-1.6,6.3,0],[.6,.12,.3])]),x:10.6};
      return {o:group('tree-h',[cyl(0x5a3a22,[0,1,0],.25,2),rock(0x7a8a3a,[0,3,0],1.7),rock(0x8a9a44,[.6,4,.3],1.1)]),x:15+r(1)*16};
    }
    case 'city': {
      if(i%11===3){ const g=billboard(i); return {o:g,x:14}; }
      if(i%4===1) return {o:group('lamp-c',[cyl(0x33363f,[0,2.6,0],.11,5.2)],[ball(0xffdf9a,[0,5.3,0],.3)]),x:10.4};
      const v=i%5, h=8+v*3.5, wins:Part[]=[]; const cs=[0xffd870,0x70d8ff,0xff70c8,0xfff4d0];
      for(let y=1.5;y<h-.8;y+=1.6) for(let z=-2.2;z<=2.2;z+=1.45) if((Math.floor(y*3+z*7+v*11)&3)!==0){ wins.push(box(cs[(v+Math.floor(y))%4],[-3.02,y,z],[.04,.8,.75])); wins.push(box(cs[(v+Math.floor(y))%4],[3.02,y,z],[.04,.8,.75])); }
      wins.push(box(v%2?0xff30a0:0x30e0ff,[0,h+.1,0],[6.1,.18,5.6]));
      return {o:group('bld'+v,[box([0x2a2f4a,0x3a2c48,0x223848,0x34343c,0x2c2440][v],[0,h/2,0],[6,h,5.5])],wins),x:15.5+r(1)*4};
    }
    case 'forest': {
      if(i%9===4) return {o:group('spr-x',spruce(true),lights(4)),x:10.8+r(1)};
      if(i%17===2) return {o:group('boulder',[rock(0x6a6e74,[0,.8,0],1.4),ball(0xf4f8ff,[0,1.9,0],[1,.3,1])]),x:11+r(1)*4};
      const o=group('spr-s',spruce(true)); o.scale.setScalar(.9+r(3)*.9); return {o,x:10.5+r(2)*16};
    }
    case 'swamp': {
      if(i%4===0) return {o:group('dead',[cyl(0x3a3020,[0,2,0],.3,4),cyl(0x3a3020,[.7,3.4,0],.14,1.8,[0,0,-.8]),cyl(0x3a3020,[-.6,2.8,0],.12,1.5,[0,0,.9]),cyl(0x3a3020,[0,4.4,.3],.1,1.2,[.5,0,0])]),x:11+r(1)*12};
      if(i%4===1) return {o:group('reeds',[...Array.from({length:9},(_,n)=>cyl(0x6a7a30,[Math.sin(n*2)*.9,.9,Math.cos(n*3)*.9],.05,1.8,[Math.sin(n)*.2,0,Math.cos(n)*.2])),...Array.from({length:4},(_,n)=>cyl(0x6a3a1a,[Math.sin(n*2)*.9,1.9,Math.cos(n*3)*.9],.12,.5))]),x:10.5+r(1)*3};
      if(i%4===2) return {o:group('shroom',[cyl(0xd8d0b0,[0,.6,0],.2,1.2)],[ball(0x60ffb0,[0,1.25,0],[.8,.4,.8]),ball(0x60ffb0,[.9,.4,.4],[.35,.2,.35])]),x:11+r(1)*6};
      return {o:group('pool',[cyl(0x1a3a30,[0,.03,0],4,.06),cyl(0x4a8a3a,[1,.08,.6],.6,.04),cyl(0x4a8a3a,[-1.5,.08,-1],.45,.04)],[ball(0x90ff60,[.4,.15,-.3],.15),ball(0x90ff60,[-1,.1,1],.1)]),x:15+r(1)*8};
    }
    case 'factory': {
      if(i%6===0) return {o:group('chimney',[cyl(0x6a4038,[0,7,0],1.3,14),cyl(0xd8d8d8,[0,12.5,0],1.36,.8),cyl(0x222222,[0,14.1,0],1.1,.3)],[ball(0xff3020,[0,14.4,1.1],.2)]),x:18+r(1)*8};
      if(i%6===1||i%6===4) return {o:group('aqua',[box(0x33363f,[0,.3,0],[3.4,.6,4.4]),box(0x33363f,[0,4,0],[3.4,.3,4.4]),...[-1,1].flatMap(a=>[-1,1].map(b=>box(0x55585f,[a*1.6,2.1,b*2.1],[.2,3.6,.2])))],[box(0x2aa88a,[0,1.9,0],[2.9,2.6,3.9]),ball(0x0c3a30,[-1.5,2,.6],[.1,.5,1]),ball(0x0c3a30,[1.5,1.5,-.8],[.1,.4,.8])]),x:13.5};
      if(i%6===2) return {o:group('pipes',[cyl(0x8a6a30,[0,3,0],.35,9,[Math.PI/2,0,0]),cyl(0x4a6a7a,[.9,3.8,0],.25,9,[Math.PI/2,0,0]),box(0x44474f,[0,1.5,-3],[.3,3,.3]),box(0x44474f,[0,1.5,3],[.3,3,.3])]),x:10.8};
      return {o:group('tank',[cyl(0x7a7468,[0,2.5,0],2.3,5),ball(0x8a8478,[0,5,0],[2.3,1,2.3]),torus(0xb8321f,[0,3,0],[2.32,2.32,.5],[Math.PI/2,0,0])]),x:16+r(1)*9};
    }
    default: { // baza mafii
      if(i%10===0) return {o:group('statue',[box(0x3a3048,[0,1.5,0],[3,3,3]),ball(0xc89a30,[0,5,0],[1.1,2.2,.9]),cone(0xc89a30,[0,2.9,0],1.2,1.2,[Math.PI,0,0]),torus(0xc89a30,[0,7.1,0],[.45,.45,.6],[Math.PI/2,0,0])],[ball(0xff2060,[-.8,5.8,-.5],.22),ball(0xff2060,[-.8,5.8,.5],.22)]),x:15};
      if(i%5===1) return {o:group('banner',[cyl(0x55505f,[0,3.5,0],.14,7),box(0x8b0f2f,[-1,5,0],[1.8,3,.1])],[ball(0xffd040,[-1,5.2,-.1],[.55,.3,.05]),cone(0xffd040,[-.35,5.2,-.1],.3,.5,[0,0,Math.PI/2])]),x:10.8};
      if(i%5===3) return {o:group('crystal',[rock(0x2a2038,[0,.5,0],1.6)],[cone(0xc040ff,[0,2.2,0],.45,2.8),cone(0x40e0ff,[.8,1.5,.3],.28,1.8,[0,0,-.4])]),x:12+r(1)*8};
      return {o:group('wall',[box(0x2e2638,[0,3,0],[2,6,7]),box(0x3e3448,[0,6.3,-2],[2,.6,1.4]),box(0x3e3448,[0,6.3,2],[2,.6,1.4])],[box(0xff40a0,[-1.02,3,0],[.04,1.4,.6]),box(0xff40a0,[1.02,3,0],[.04,1.4,.6])]),x:19+r(1)*6};
    }
  }
}

/* ---------- dalekie tło: żeby za poboczem nie było pustego pola ---------- */
const FAR_P=80; // wzór powtarza się co tyle metrów, więc przewijanie nie ma szwów
interface Layer { key:string; body:Part[]; glow?:Part[]; n:number; x0:number; x1:number; s0:number; s1:number; turn?:boolean; }
const tower=(h:number,w:number,c:number,lit:number):{body:Part[];glow:Part[]}=>{ const glow:Part[]=[]; for(let y=2;y<h-1;y+=2.2) for(let z=-w/3;z<=w/3+.1;z+=w/3) if((Math.floor(y*5+z*3+h)&3)!==0){ glow.push(box(lit,[-w/2-.03,y,z],[.04,.9,.9])); glow.push(box(lit,[w/2+.03,y,z],[.04,.9,.9])); } return {body:[box(c,[0,h/2,0],[w,h,w])],glow}; };
function farLayers(theme:string):Layer[]{
  const trees=(n:number,x0:number,x1:number,s0=1,s1=2.1):Layer=>({key:'spr-s',body:spruce(true),n,x0,x1,s0,s1});
  const homes=(n:number,x0:number,x1:number):Layer[]=>[0,1].map(i=>{ const h=house(i); return {key:'house'+i,body:h.body,glow:h.glow,n,x0,x1,s0:.9,s1:1.4,turn:true}; });
  switch(theme){
    case 'village': return [...homes(3,25,48),trees(18,27,60),trees(26,58,105,1.5,2.8)];
    case 'forest': return [trees(34,24,45,1.1,2.2),trees(40,44,75,1.5,2.8),trees(30,74,115,2,3.4)];
    case 'highway': return [...homes(1,42,70),trees(16,30,60,.9,1.8),trees(30,58,110,1.6,3)];
    case 'city': return [0,1,2].map(i=>{ const t=tower([12,19,27][i],[6,7,8][i],[0x242a42,0x2e2440,0x1c2c3c][i],[0xffd870,0x70d8ff,0xff90d0][i]); return {key:'far-t'+i,...t,n:[8,6,5][i],x0:[25,38,55][i],x1:[38,58,100][i],s0:.9,s1:1.3}; });
    case 'swamp': return [{key:'far-dead',body:[cyl(0x2e281c,[0,2.5,0],.35,5),cyl(0x2e281c,[.9,4,0],.16,2.4,[0,0,-.8]),cyl(0x2e281c,[-.8,3.4,0],.14,2,[0,0,.9])],n:22,x0:23,x1:60,s0:.8,s1:1.8},{key:'far-bush',body:[rock(0x2c4a2a,[0,1,0],2.2),rock(0x35582c,[1.6,.8,.5],1.6)],n:24,x0:28,x1:80,s0:.8,s1:2},trees(20,60,110,1.4,2.6)];
    case 'factory': { const hall=tower(8,10,0x4a4448,0xffb050); return [{key:'far-hall',...hall,n:5,x0:30,x1:55,s0:.8,s1:1.3},{key:'far-chim',body:[cyl(0x5a3830,[0,8,0],1.3,16),cyl(0xc8c8c8,[0,14,0],1.36,.8)],n:5,x0:35,x1:90,s0:.8,s1:1.5},{key:'far-tank',body:[cyl(0x6a645a,[0,2.5,0],2.6,5),ball(0x7a746a,[0,5,0],[2.6,1.1,2.6])],n:8,x0:28,x1:80,s0:.9,s1:1.6}]; }
    default: { const t=tower(16,6,0x2a2034,0xff40a0); return [{key:'far-keep',...t,n:6,x0:30,x1:80,s0:.8,s1:1.5},{key:'far-crag',body:[rock(0x241c34,[0,2,0],4),cone(0x1c1628,[1,6,0],2.5,7)],n:14,x0:28,x1:105,s0:.8,s1:2.4}]; }
  }
}
function buildFar(theme:string){
  const g=new THREE.Group(), o=new THREE.Object3D();
  farLayers(theme).forEach((L,li)=>{
    const meshes=[mesh(cached(L.key,()=>L.body)),...(L.glow?.length?[mesh(cached(L.key+':g',()=>L.glow!),glowMat,false)]:[])];
    const reps=7, total=L.n*reps*2;
    for(const m of meshes){
      const im=new THREE.InstancedMesh(m.geometry,m.material,total); im.frustumCulled=false; let k=0;
      for(const side of [-1,1]) for(let n=0;n<L.n;n++){
        const r=(q:number)=>{ const v=Math.sin((li+1)*57.3+n*91.7+q*13.3+side*7.1)*43758.5453; return v-Math.floor(v); };
        for(let p=0;p<reps;p++){
          o.position.set(side*(L.x0+r(1)*(L.x1-L.x0)),0,-240+p*FAR_P+(n+r(2)*.8)*FAR_P/L.n); o.rotation.y=L.turn?side*-Math.PI/2+(r(3)-.5):r(3)*6.3; o.scale.setScalar(L.s0+r(4)*(L.s1-L.s0)); o.updateMatrix(); im.setMatrixAt(k++,o.matrix);
        }
      }
      g.add(im);
    }
  });
  return g;
}

export class Environment {
  root=new THREE.Group();
  private far=new THREE.Group();
  private props:Prop[]=[]; private road:THREE.CanvasTexture; private ground:THREE.MeshStandardMaterial; private roadMat:THREE.MeshStandardMaterial; private snow:THREE.Points; private sky:THREE.Mesh; level=-1; roadMode:'front'|'always'|'never'='front'; private roll=0;
  constructor(private scene:THREE.Scene, readonly sun:THREE.DirectionalLight, readonly hemi:THREE.HemisphereLight){
    const c=document.createElement('canvas'); c.width=256; c.height=256; const x=c.getContext('2d')!;
    x.fillStyle='#fff'; x.fillRect(0,0,256,256);
    for(let i=0;i<2600;i++){ const v=200+Math.random()*55|0; x.fillStyle=`rgb(${v},${v},${v})`; x.fillRect(Math.random()*256,Math.random()*256,3,3); }
    x.fillStyle='rgba(255,255,255,1)'; for(const px of [8,242]) x.fillRect(px,0,6,256);
    x.filter='brightness(3)'; x.fillStyle='#fff'; for(const px of [66,125,186]) x.fillRect(px,30,5,110);
    this.road=new THREE.CanvasTexture(c); this.road.wrapT=THREE.RepeatWrapping; this.road.repeat.set(1,ROAD_LEN/TILE); this.road.colorSpace=THREE.SRGBColorSpace; this.road.anisotropy=8;
    this.roadMat=new THREE.MeshStandardMaterial({map:this.road,roughness:.92});
    const road=new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF*2+1.4,ROAD_LEN),this.roadMat); road.rotation.x=-Math.PI/2; road.position.z=0; road.receiveShadow=true;
    this.ground=new THREE.MeshStandardMaterial({roughness:1});
    const gr=new THREE.Mesh(new THREE.PlaneGeometry(500,ROAD_LEN+100),this.ground); gr.rotation.x=-Math.PI/2; gr.position.set(0,-.06,0); gr.receiveShadow=true;
    const n=1200, pos=new Float32Array(n*3); for(let i=0;i<n;i++){ pos[i*3]=(Math.random()-.5)*70; pos[i*3+1]=Math.random()*22; pos[i*3+2]=Math.random()*110-50; }
    const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.BufferAttribute(pos,3));
    this.snow=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:.11,transparent:true,opacity:.75,depthWrite:false})); this.snow.frustumCulled=false;
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(5,20,14),new THREE.MeshBasicMaterial({color:0xfff4c8,fog:false,toneMapped:false}));
    scene.add(road,gr,this.snow,this.root,this.sky);
  }
  setLevel(i:number){
    if(i===this.level) return; this.level=i; const L=LEVELS[i];
    this.scene.background=new THREE.Color(L.sky); this.scene.fog=new THREE.Fog(L.fog,55,165);
    this.ground.color.set(L.ground); this.roadMat.color.set(L.road).multiplyScalar(1.5);
    this.sun.color.set(L.sun); this.sun.intensity=L.sunI; this.hemi.color.set(L.sky).lerp(new THREE.Color(0xffffff),.5); this.hemi.groundColor.set(L.ground); this.hemi.intensity=L.amb;
    this.sky.position.set(L.night?-45:55,L.night?38:30,160); (this.sky.material as THREE.MeshBasicMaterial).color.set(L.night?0xdfe8ff:0xffe6a0);
    this.root.clear(); this.props=[];
    for(const m of this.far.children) (m as THREE.InstancedMesh).dispose();
    this.far=buildFar(L.props); this.root.add(this.far);
    const count=L.props==='forest'?180:L.props==='city'?88:112;
    for(const side of [-1,1]) for(let n=0;n<count/2;n++){
      const {o,x}=makeProp(L.props,n*(side>0?1:1)+(side>0?0:101));
      if(x===0&&side<0) continue;
      o.position.set(x*side,0,Z0+(n+(side>0?.5:0))*SPAN/(count/2));
      if(x!==0 && o.rotation.y) o.rotation.y*=-side; else if(x!==0 && side<0 && !['city'].includes(L.props)) o.rotation.y=Math.PI*(o.children.length>2?0:1);
      this.root.add(o); this.props.push({o,span:SPAN});
    }
  }
  /** push: 0..1 — jak bardzo motocykl dociska do przedniej granicy. */
  update(dt:number,speed:number,focusZ:number,push=0){
    for(const p of this.props){ p.o.position.z-=speed*dt; if(p.o.position.z<Z0) p.o.position.z+=p.span; }
    this.far.position.z=(this.far.position.z-speed*dt)%FAR_P;
    const want=this.roadMode==='always'?1:this.roadMode==='never'?0:push;
    this.roll+=(want-this.roll)*Math.min(1,dt*4); // łagodny rozruch i hamowanie asfaltu
    // w stronę kamery, w tempie przeszkód (0,75), żeby dziury nie ślizgały się po asfalcie
    this.road.offset.y=(this.road.offset.y-speed*.75*this.roll*dt/TILE)%1;
    const a=this.snow.geometry.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<a.count;i++){ let y=a.getY(i)-dt*2.2, z=a.getZ(i)-speed*dt*.35; if(y<0) y+=22; if(z<-50) z+=110; a.setY(i,y); a.setZ(i,z); }
    a.needsUpdate=true; this.snow.position.z=focusZ;
  }
}
