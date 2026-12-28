import * as THREE from 'three';
import { ENEMIES, BOSSES, type EnemyType, type BossType, type VehicleType, SKINS } from '../../shared/data';
import { box, ball, rock, cyl, cone, torus, cached, mesh, mat, metalMat, glowMat, textTexture, type Part } from './build';

import { useCustom } from './custom';

const shade=(c:number,k:number)=>new THREE.Color(c).multiplyScalar(k).getHex();

/* ================= KARP ================= */
// Model patrzy w stronę +Z, długość ok. 2 jednostek.
function carpBody(color:number,belly:number,angry=true):Part[]{
  const dark=shade(color,.6);
  const P:Part[]=[
    ball(color,[0,0,0],[.52,.66,.95]), ball(belly,[0,-.17,.06],[.47,.52,.86]),
    ball(color,[0,.04,.52],[.45,.52,.5]),
    torus(0xe58c7a,[0,-.12,1.02],[.17,.14,.2]), ball(0x3a0d0d,[0,-.12,.98],[.13,.1,.08]),
    cone(dark,[0,.7,-.1],.22,.55,[-.5,0,0]), cone(dark,[0,.63,-.42],.18,.4,[-.8,0,0]),
  ];
  for(const s of [-1,1]){
    P.push(ball(0xffffff,[s*.36,.2,.68],.19), ball(0x101010,[s*.45,.2,.82],.09));
    if(angry) P.push(box(dark,[s*.34,.43,.74],[.34,.08,.14],[0,0,s*.45]));
    P.push(cyl(0xc97b5a,[s*.27,-.3,.98],.025,.4,[0,0,s*.9]));
    for(let i=0;i<4;i++) P.push(ball(shade(color,1.25),[s*.47,.14-(i%2)*.18,.15-i*.23],[.07,.13,.11]));
  }
  return P;
}
const tailParts=(color:number):Part[]=>[ cyl(color,[0,0,-.12],.16,.34,[Math.PI/2,0,0]), cone(shade(color,.7),[0,.22,-.48],.18,.7,[1.0+Math.PI,0,0]), cone(shade(color,.7),[0,-.22,-.48],.18,.7,[-1.0,0,0]) ];
const finParts=(color:number,s:number):Part[]=>[ cone(shade(color,.75),[s*.24,-.06,-.1],.17,.55,[-.5,0,-s*1.9]) ];

function extras(type:EnemyType):{parts:Part[];glow?:Part[]}{
  switch(type){
    case 'samobojca': return {parts:[torus(0x222222,[0,0,-.05],[.6,.72,.5]),cyl(0xb3261e,[.3,.62,.1],.11,.5),cyl(0xb3261e,[-.3,.62,.1],.11,.5),cyl(0x222222,[0,.75,.3],.03,.3)],glow:[ball(0xffaa00,[0,.95,.3],.1)]};
    case 'pancerny': return {parts:[box(0x7d8894,[0,.55,0],[.8,.22,1.1]),box(0x6b7580,[.52,.05,-.05],[.18,.75,1.0]),box(0x6b7580,[-.52,.05,-.05],[.18,.75,1.0]),box(0x848f9b,[0,.45,.6],[.78,.3,.4],[.35,0,0]),cone(0xd5d9de,[0,.85,.55],.1,.4),cone(0xd5d9de,[0,.85,.05],.1,.4),cone(0xd5d9de,[0,.85,-.45],.1,.4)]};
    case 'snajper': return {parts:[cyl(0x161616,[.42,.45,.5],.09,1.3,[Math.PI/2,0,0]),cyl(0x333333,[.42,.62,.3],.1,.4,[Math.PI/2,0,0]),cone(0x2f4a26,[0,.72,.2],.42,.3)],glow:[ball(0xff1030,[.42,.62,.53],.07)]};
    case 'ninja': return {parts:[torus(0xc21f1f,[0,.32,.45],[.46,.46,.3],[Math.PI/2,0,0]),box(0xc21f1f,[.1,.3,-.12],[.08,.1,.7],[.3,.3,0]),box(0xc21f1f,[-.1,.24,-.1],[.08,.1,.6],[-.2,-.35,0]),box(0xcfd6dd,[0,.8,-.1],[.05,.1,1.3],[.5,0,0])]};
    case 'mutant': return {parts:[ball(0x8cff4a,[.3,.6,-.1],.24),ball(0x8cff4a,[-.4,.35,-.4],.18),ball(0xffffff,[0,.62,.62],.2),ball(0x101010,[0,.64,.8],.09),cone(0xe8e0c0,[.22,-.3,1.0],.06,.28),cone(0xe8e0c0,[-.22,-.3,1.0],.06,.28),cone(0xe8e0c0,[0,.02,1.04],.06,.22,[Math.PI,0,0]),cone(0x3d1a5c,[.45,.45,.2],.12,.5,[0,0,-.9]),cone(0x3d1a5c,[-.45,.45,.2],.12,.5,[0,0,.9])]};
    case 'rozdymka': { const p:Part[]=[ball(0xf0a040,[0,0,0],[.78,.78,.74])]; for(let i=0;i<22;i++){ const a=i*2.4,y=1-2*(i+.5)/22,r=Math.sqrt(1-y*y); const n=new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r); if(n.z>.55) continue; const e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),n)); p.push(cone(0x7a3b10,[n.x*.82,n.y*.82,n.z*.78],.07,.25,[e.x,e.y,e.z])); } return {parts:p}; }
    case 'medyk': return {parts:[box(0xffffff,[0,.78,.25],[.55,.28,.45]),box(0xd61f1f,[0,.8,.49],[.3,.09,.02]),box(0xd61f1f,[0,.8,.49],[.09,.24,.02]),torus(0x333333,[0,-.05,.45],[.5,.55,.2])],glow:[box(0x40ff80,[0,1.25,.1],[.36,.11,.11]),box(0x40ff80,[0,1.25,.1],[.11,.36,.11])]};
    case 'dzwigar': return {parts:[torus(0x3a2416,[0,-.05,-.1],[.6,.74,.9]),box(0xd8d8d8,[0,-.05,.64],[.28,.2,.06]),torus(0xd01818,[0,.42,.42],[.44,.4,.3],[Math.PI/2,0,0]),
      ...[-1,1].flatMap(k=>[ball(0xc97a4a,[k*.72,.05,.25],[.3,.26,.28]),ball(0xc97a4a,[k*.95,-.25,.45],[.2,.2,.3]),ball(0x222222,[k*.98,-.35,.75],.2)]),box(0x4a2e18,[.18,-.02,1.05],[.34,.08,.1],[0,0,-.3]),box(0x4a2e18,[-.18,-.02,1.05],[.34,.08,.1],[0,0,.3])]};
    case 'mikolaj': return {parts:[cone(0xc81414,[0,.95,.3],.34,.7,[-.45,0,0]),ball(0xffffff,[0,1.24,.14],.13),torus(0xffffff,[0,.66,.4],[.34,.34,.3],[Math.PI/2,0,0]),ball(0xffffff,[0,-.45,.8],[.34,.34,.2]),box(0x2a7a35,[.65,-.2,0],[.4,.4,.4]),box(0xffd020,[.65,-.2,0],[.42,.08,.42])]};
    case 'zloty': return {parts:[],glow:[torus(0xfff2a0,[0,1.05,.25],[.26,.26,.2],[Math.PI/2,0,0])]};
    default: return {parts:[]};
  }
}

export interface Fish { root:THREE.Group; inner:THREE.Group; tail:THREE.Mesh; fins:THREE.Mesh[]; flashMat?:THREE.MeshStandardMaterial; body:THREE.Mesh; }
const flashMaterial=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.8});
export { flashMaterial };

function fishBase(key:string,color:number,belly:number,material:THREE.Material,extra:Part[],glow?:Part[]):Fish{
  const root=new THREE.Group(), inner=new THREE.Group(); root.add(inner);
  const body=mesh(cached('body:'+key,()=>[...carpBody(color,belly),...extra]),material);
  const tail=mesh(cached('tail:'+key,()=>tailParts(color)),material); tail.position.z=-.9;
  const fins=[-1,1].map(s=>{ const f=mesh(cached(`fin${s}:${key}`,()=>finParts(color,s)),material); f.position.set(s*.45,-.25,.2); return f; });
  inner.add(body,tail,...fins);
  if(glow?.length) inner.add(mesh(cached('glow:'+key,()=>glow),glowMat,false));
  return {root,inner,tail,fins,body};
}

const goldMat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.8,roughness:.25,emissive:0x553a00,flatShading:true});
export function makeCarp(type:EnemyType):Fish{
  const d=ENEMIES[type]; const x=extras(type);
  const f=fishBase(type,d.color,d.belly,type==='zloty'?goldMat:type==='pancerny'?metalMat:mat,x.parts,x.glow);
  f.inner.scale.setScalar(d.scale);
  if(type==='galareta'){ const jelly=new THREE.Mesh(new THREE.IcosahedronGeometry(1.15,1).scale(.85,.85,1.25),new THREE.MeshStandardMaterial({color:0xbfffe8,flatShading:true,transparent:true,opacity:.28,roughness:.1,depthWrite:false})); f.inner.add(jelly); }
  if(useCustom('karp-'+type,f.inner,[f.body,f.tail],true)) f.inner.children.forEach(o=>{ if((o as THREE.Mesh).isMesh) o.visible=false; });
  return f;
}

export function makeBoss(type:BossType):Fish{
  const d=BOSSES[type]; const parts:Part[]=[], glow:Part[]=[];
  if(type==='mega') parts.push(ball(0x5a4a18,[.3,.55,.2],.13),ball(0x5a4a18,[-.35,.5,-.2],.16),cone(0xeee6c8,[.18,-.28,1.02],.05,.2),cone(0xeee6c8,[-.18,-.28,1.02],.05,.2));
  if(type==='janusz') parts.push(box(0x4a2e18,[.2,-.01,1.06],[.4,.1,.12],[0,0,-.3]),box(0x4a2e18,[-.2,-.01,1.06],[.4,.1,.12],[0,0,.3]),
    ball(0x2f5d8a,[0,.62,.45],[.4,.2,.4]),box(0x2f5d8a,[0,.6,.82],[.4,.05,.3]),
    box(0xf4f4f4,[0,-.28,-.05],[1.02,.55,.9]), // podkoszulek
    box(0x8a5a2a,[.4,-.85,.25],[.3,.08,.55]),box(0x8a5a2a,[-.4,-.85,.25],[.3,.08,.55]),box(0xffffff,[.4,-.77,.25],[.24,.1,.3]),box(0xffffff,[-.4,-.77,.25],[.24,.1,.3]),
    cyl(0x3a7a2a,[.75,-.2,.45],.14,.45),cyl(0xf4e8c0,[.75,.07,.45],.07,.12));
  if(type==='karpator'){ parts.push(box(0x4a5866,[0,.55,.1],[.7,.3,1.1]),box(0x8796a5,[.55,0,-.1],[.14,.6,.9]),box(0x8796a5,[-.55,0,-.1],[.14,.6,.9]),
    cyl(0x222a33,[.62,.3,.4],.14,1.1,[Math.PI/2,0,0]),cyl(0x222a33,[-.62,.3,.4],.14,1.1,[Math.PI/2,0,0]),box(0x222a33,[0,-.42,.7],[.7,.22,.6]),cyl(0xb0bcc8,[.25,.82,-.3],.03,.6),cyl(0xb0bcc8,[-.25,.82,-.3],.03,.6));
    glow.push(ball(0xff2020,[.46,.2,.83],.12),ball(0xff2020,[-.46,.2,.83],.12),ball(0x40e0ff,[.62,.3,.97],.1),ball(0x40e0ff,[-.62,.3,.97],.1),ball(0xff2020,[.25,1.12,-.3],.06),ball(0xff2020,[-.25,1.12,-.3],.06)); }
  if(type==='krol'){ parts.push(cyl(0xffcc20,[0,.78,.3],.34,.22),box(0x8b0f2f,[0,.1,-.55],[1.15,.9,.8]),box(0xffffff,[0,.56,-.35],[1.18,.1,.5]),cyl(0xffcc20,[.78,-.1,.35],.05,1.4),ball(0xffcc20,[.78,.68,.35],.14));
    for(let i=0;i<7;i++){ const a=i/7*Math.PI*2; parts.push(cone(0xffcc20,[Math.cos(a)*.3,1.02,.3+Math.sin(a)*.3],.08,.3)); glow.push(ball(i%2?0xff3060:0x40c0ff,[Math.cos(a)*.34,.8,.3+Math.sin(a)*.34],.05)); } }
  const m=(type==='karpator'?metalMat:mat);
  const f=fishBase('boss-'+type,d.color,d.belly,m,parts,glow);
  f.inner.scale.setScalar(d.scale);
  if(useCustom('boss-'+type,f.inner,[f.body,f.tail],true)) f.inner.children.forEach(o=>{ if((o as THREE.Mesh).isMesh) o.visible=false; });
  return f;
}

/* ================= MOTOCYKL ================= */
export interface Bike { root:THREE.Group; lean:THREE.Group; wheels:THREE.Mesh[]; gun:THREE.Group; muzzle:THREE.Object3D; }
const wheelGeo=()=>cached('wheel',()=>[torus(0x17171a,[0,0,0],[.36,.36,.55],[0,Math.PI/2,0]),cyl(0xb8bcc4,[0,0,0],.14,.2,[0,0,Math.PI/2]),box(0x9aa0a8,[0,0,0],[.05,.62,.07]),box(0x9aa0a8,[0,0,0],[.05,.07,.62])]);
export const isXmas=()=>{ const d=new Date(); return d.getMonth()===11&&d.getDate()>=6; };
/** Korona mistrza wczorajszego wyzwania — unosi się nad głową. */
function championCrown(){ const m=mesh(cached('champ',()=>[cyl(0xffd21a,[0,0,0],.24,.14),...[0,1,2,3,4].map(i=>cone(0xffd21a,[Math.cos(i*1.256)*.2,.17,Math.sin(i*1.256)*.2],.07,.24)),ball(0x30c0ff,[0,0,.25],.07),ball(0x30c0ff,[0,0,-.25],.07)]),glowMat,false); m.position.set(0,2.95,-.15); return m; }
export interface Look { color:number; hat?:string; suit?:number; helm?:number; tone?:number; champ?:boolean; }
export const lookKey=(l:Look)=>[l.color,l.hat,l.suit,l.helm,l.tone,!!l.champ].join(':');
export function makeBike(kind:number,look:Look):Bike{
  const color=look.color, hat=look.hat||'auto', tone=look.tone??0xe8b894;
  const skin=SKINS.find(k=>k.color===color);
  // zestaw (skórka) ubiera wszystko naraz; inaczej każdy kolor osobno (-1 = jak motor)
  const suit=skin||(look.suit??-1)<0?shade(color,.55):look.suit!, helm=skin||(look.helm??-1)<0?color:look.helm!;
  const hsl={h:0,s:0,l:0}; new THREE.Color(helm).getHSL(hsl);
  const visor=hsl.l<.2?new THREE.Color(helm).lerp(new THREE.Color(0xffffff),.35).getHex():shade(helm,.4);
  const root=new THREE.Group(), lean=new THREE.Group(); root.add(lean);
  const fat=kind===2?1.45:1, long=kind===2?1.2:1, sport=kind===3;
  const dark=0x26282e, chrome=0xc9ced6;
  const P:Part[]=[
    box(dark,[0,.55,0],[.26*fat,.28,1.25*long]), box(dark,[0,.42,.05],[.34*fat,.3,.45]), cyl(chrome,[0,.38,.1],.17*fat,.42,[0,0,Math.PI/2]),
    ball(color,[0,.84,.22],[.24*fat,.19,.42]), box(0x3a2418,[0,.79,-.35],[.3*fat,.12,.62]), box(color,[0,.72,-.72*long],[.3*fat,.14,.36],[.25,0,0]),
    box(color,[0,.78,.72*long],[.22*fat,.07,.42],[-.15,0,0]),
    cyl(chrome,[.14,.72,.62*long],.035,.85,[-.45,0,0]), cyl(chrome,[-.14,.72,.62*long],.035,.85,[-.45,0,0]),
    cyl(chrome,[0,1.12,.47],.032,.82,[0,0,Math.PI/2]), cyl(0x111111,[.38,1.12,.47],.05,.16,[0,0,Math.PI/2]), cyl(0x111111,[-.38,1.12,.47],.05,.16,[0,0,Math.PI/2]),
    cyl(chrome,[.25*fat,.4,-.45],.07,.95,[Math.PI/2-.08,0,0]),
    // kierowca — kurier Zbyszek i koledzy
    box(0x3b4a6b,[.19,.82,-.12],[.18,.18,.6],[.25,0,0]), box(0x3b4a6b,[-.19,.82,-.12],[.18,.18,.6],[.25,0,0]),
    box(0x3b4a6b,[.24,.58,.22],[.16,.5,.17],[-.3,0,0]), box(0x3b4a6b,[-.24,.58,.22],[.16,.5,.17],[-.3,0,0]),
    box(0x17171a,[.26,.33,.34],[.19,.14,.32]), box(0x17171a,[-.26,.33,.34],[.19,.14,.32]),
    box(suit,[0,1.24,-.24],[.5,.66,.3],[sport?.55:.18,0,0]),
    box(suit,[.3,1.3,.06],[.14,.14,.62],[.35,-.12,0]),
    ball(tone,[0,1.74,sport?0:-.14],.21), ball(helm,[0,1.82,sport?-.02:-.17],[.26,.22,.27]), box(visor,[0,1.76,sport?.2:.06],[.34,.11,.08]),
    box(0x6b4a2a,[0,1.51,.01],[.3,.04,.02]),
  ];
  if(sport) P.push(ball(color,[0,.82,.55],[.3,.33,.45]),box(0x9fd8ff,[0,1.16,.66],[.36,.26,.04],[-.6,0,0]),box(color,[0,.78,-.85],[.2,.1,.4],[.5,0,0]));
  if(kind===2) P.push(cyl(chrome,[-.36,.4,-.45],.07,1.1,[Math.PI/2,0,0]),box(0x3a2418,[.34,.72,-.62],[.18,.34,.44]),box(0x3a2418,[-.34,.72,-.62],[.18,.34,.44]));
  if(kind===0) P.push(box(0x8a6a3a,[0,.95,-.8],[.42,.26,.34]),cyl(chrome,[0,1.05,.68],.02,.3));
  const hy=1.82, hz=sport?-.02:-.17; // czubek głowy kierowcy
  if(hat==='auto'&&isXmas()) P.push(cone(0xd01818,[0,hy+.34,hz-.06],.2,.44,[-.5,0,0]),ball(0xffffff,[0,hy+.51,hz-.18],.08),torus(0xffffff,[0,hy+.16,hz-.01],[.2,.2,.22],[Math.PI/2,0,0]));
  if(hat==='kask') P.push(ball(0x5c6b3a,[0,hy+.07,hz],[.31,.25,.32]),torus(0x2a2a20,[0,hy+.02,hz],[.3,.3,.18],[Math.PI/2,0,0]));
  if(hat==='wedkarz') P.push(cyl(0x7a8a4a,[0,hy+.14,hz],.37,.05),cyl(0x6a7a3a,[0,hy+.26,hz],.21,.2),torus(0xd8a030,[0,hy+.19,hz],[.21,.21,.2],[Math.PI/2,0,0]));
  if(hat==='kucharz') P.push(cyl(0xf6f6f6,[0,hy+.28,hz],.17,.3),ball(0xffffff,[0,hy+.5,hz],[.3,.19,.3]));
  if(hat==='silacz') P.push(torus(0xd8261c,[0,hy+.04,hz],[.28,.28,.55],[Math.PI/2,0,0]),box(0xd8261c,[0,hy,hz-.34],[.1,.08,.22],[-.4,0,0]));
  if(hat==='korona') P.push(cyl(0xffcc20,[0,hy+.2,hz],.2,.15),...[0,1,2,3,4].map(i=>cone(0xffcc20,[Math.cos(i*1.256)*.17,hy+.36,hz+Math.sin(i*1.256)*.17],.06,.2)),ball(0xff3060,[0,hy+.2,hz+.2],.05));
  if(hat==='rogi') P.push(cone(0xb01818,[.2,hy+.28,hz],.09,.36,[0,0,-.45]),cone(0xb01818,[-.2,hy+.28,hz],.09,.36,[0,0,.45]));
  lean.add(mesh(cached(`bike${kind}:${lookKey(look)}`,()=>P),skin?.metal?metalMat:mat));
  if(hat==='aureola') lean.add(mesh(cached('halo',()=>[torus(0xffe870,[0,2.3,-.15],[.27,.27,.3],[Math.PI/2,0,0])]),glowMat,false));
  if(skin?.glow){ const g=skin.glow;
    lean.add(mesh(cached('skin:'+skin.id+fat+long+sport,()=>[
      ...[1,-1].flatMap(x=>[box(g,[x*.19*fat,.55,0],[.08,.13,1.2*long]),box(g,[x*.18*fat,.72,-.72*long],[.07,.1,.38]),ball(g,[x*.23*fat,.86,.22],[.09,.09,.34]),
        box(g,[x*.26,1.25,-.24],[.05,.6,.07],[sport?.55:.18,0,0]),box(g,[x*.19,.93,-.12],[.06,.06,.6],[.25,0,0])]),
    ]),glowMat,false)); }
  if(look.champ) root.add(championCrown());
  lean.add(mesh(cached('headlight',()=>[ball(0xfff3c0,[0,.98,.72],[.13,.13,.09])]),glowMat,false));
  lean.add(mesh(cached('tail-light',()=>[box(0xff2020,[0,.74,-.92],[.18,.07,.05])]),glowMat,false));
  const wheels=[.82*long,-.72*long].map((z,i)=>{ const w=mesh(wheelGeo()); w.position.set(0,.45,z); w.scale.x=i?fat*1.4:fat; lean.add(w); return w; });
  const gun=new THREE.Group(); gun.position.set(-.32,1.42,0);
  gun.add(mesh(cached('gun',()=>[box(0x2b2d33,[0,0,.42],[.13,.17,.6]),cyl(0x55585f,[0,.03,.9],.055,.5,[Math.PI/2,0,0]),box(0x5a3a1e,[0,-.15,.22],[.1,.24,.13],[-.3,0,0]),box(shade(0x3b4a6b,1),[.08,-.03,.08],[.13,.13,.46])]),metalMat));
  const muzzle=new THREE.Object3D(); muzzle.position.set(0,.03,1.2); gun.add(muzzle); lean.add(gun);
  root.scale.setScalar(1.12);
  return {root,lean,wheels,gun,muzzle};
}

/* ================= POJAZDY ================= */
export interface Truck { root:THREE.Group; wheels:THREE.Mesh[]; doors:THREE.Group[]; body:THREE.Mesh; bar:HealthBar; }
export interface HealthBar { root:THREE.Group; fill:THREE.Mesh; }
export function makeBar(width:number,color=0xff4030):HealthBar{
  const root=new THREE.Group();
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(width+.14,.34),new THREE.MeshBasicMaterial({color:0x101014,transparent:true,opacity:.75,depthTest:false}));
  const g=new THREE.PlaneGeometry(width,.22); g.translate(width/2,0,0);
  const fill=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,depthTest:false,toneMapped:false})); fill.position.x=-width/2;
  bg.renderOrder=10; fill.renderOrder=11; root.add(bg,fill); return {root,fill};
}
const slogans=[['KARPEX','świeża ryba od 1989'],['TRANSPORT ŻYWY','proszę nie pukać'],['WANNA-TRANS','dowieziemy przed gwiazdką'],['RYBY U ZDZICHA','chlup!'],['KARPIOWA MAFIA','nic nie widziałeś'],['GALARETA sp. z o.o.','' ]];
const sloganTex:THREE.Texture[]=[];
function sign(i:number,w:number,h:number){
  const k=i%slogans.length; sloganTex[k]??=textTexture(slogans[k].filter(Boolean),'#f4efe0',['#b3261e','#1e4fa3','#146b3a','#8a4b10','#1d1d22','#6b2f8f'][k]);
  return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:sloganTex[k],roughness:.6}));
}
export function makeVehicle(type:VehicleType,id:number):Truck{
  const root=new THREE.Group(); const colors=[0xd9dde2,0x3f7fc4,0xe0a32e,0x57a05a,0xb0463c,0x8d8f99]; const c=colors[id%colors.length];
  const dims={furgonetka:[2.3,2.3,4.8],bus:[2.6,2.6,7],ciezarowka:[2.9,3,8.8]}[type]; const [w,h,l]=dims;
  const P:Part[]=[box(0x22242a,[0,.65,0],[w*.92,.3,l*.96])];
  const glass=0x274a66;
  if(type==='ciezarowka'){
    P.push(box(c,[0,1.95,l/2-1.1],[w,2.3,2.0]),box(glass,[0,2.5,l/2-.08],[w*.86,.85,.08]),box(0xd5d8de,[0,2.35,-1.2],[w,2.9,l-2.6]),box(0x9aa0aa,[0,3.85,-1.2],[w*.6,.14,l-3.4]));
    for(let i=0;i<5;i++) P.push(box(0xaab0ba,[w/2+.02,2.35,-l/2+1+i*1.3],[.05,2.8,.12]),box(0xaab0ba,[-w/2-.02,2.35,-l/2+1+i*1.3],[.05,2.8,.12]));
  } else if(type==='bus'){
    P.push(box(c,[0,1.45,0],[w,1.3,l]),box(glass,[0,2.45,0],[w*.97,.75,l*.98]),box(c,[0,2.98,0],[w,.34,l]));
    for(let i=0;i<=5;i++) for(const s of [-1,1]) P.push(box(c,[s*(w/2-.03),2.45,-l/2+.15+i*(l-.3)/5],[.1,.76,.22]));
    P.push(box(0x14161c,[0,3.18,.6],[w*.6,.1,1.6]));
  } else {
    P.push(box(c,[0,1.75,-.55],[w,2,l-1.3]),box(c,[0,1.35,l/2-.65],[w,1.2,1.3]),box(glass,[0,2.3,l/2-1.0],[w*.9,.72,.55],[-.5,0,0]),box(0x14161c,[0,2.8,-1],[w*.6,.1,1.3]));
  }
  for(const s of [-1,1]) P.push(ball(0xfff2b0,[s*w*.33,1.15,l/2+.02],[.18,.14,.08]),box(0xff3020,[s*w*.4,1.1,-l/2-.02],[.22,.3,.08]));
  P.push(box(0x55585f,[0,.75,l/2+.05],[w,.25,.2]),box(0x55585f,[0,.75,-l/2-.05],[w,.25,.2]));
  const body=mesh(cached(`veh:${type}:${id%colors.length}`,()=>P)); root.add(body);
  const wheelZ=type==='ciezarowka'?[l/2-1,-l/2+2.4,-l/2+1]:[l/2-1,-l/2+1.1];
  const wheels:THREE.Mesh[]=[];
  for(const z of wheelZ) for(const s of [-1,1]){ const wm=mesh(wheelGeo()); wm.position.set(s*(w/2-.05),.55,z); wm.scale.set(2.2,1.2,1.2); root.add(wm); wheels.push(wm); }
  for(const s of [-1,1]){ const sg=sign(id,l*.55,type==='bus'?1.05:1.3); sg.position.set(s*(w/2+.07),type==='bus'?1.45:type==='ciezarowka'?2.5:1.8,type==='bus'?0:-.8); sg.rotation.y=s*Math.PI/2; root.add(sg); }
  const doors=[-1,1].map(s=>{ const g=new THREE.Group(); g.position.set(s*w/2,type==='ciezarowka'?2.35:1.75,-l/2-.14); const dm=mesh(cached(`door${s}:${type}:${id%colors.length}`,()=>[box(shade(c,.85),[-s*w/4,0,0],[w/2-.04,h*.72,.1]),box(0x22242a,[-s*w*.43,0,-.08],[.08,.5,.06])])); g.add(dm); root.add(g); return g; });
  // karpie wyglądające z włazu dachowego
  for(let i=0;i<2;i++){ const f=makeCarp('zwykly'); f.inner.scale.setScalar(.6); f.root.position.set((i-.5)*.8,type==='ciezarowka'?3.95:type==='bus'?3.25:2.8,type==='bus'?.6-i*.4:-1-i*.3); f.root.rotation.x=-1.2; f.root.name='peek'; root.add(f.root); }
  if(useCustom('pojazd-'+type,root,[body])) root.children.forEach(o=>{ if((o as THREE.Mesh).isMesh||doors.includes(o as THREE.Group)) o.visible=false; });
  const bar=makeBar(3.2); bar.root.position.y=type==='ciezarowka'?5:4.3; root.add(bar.root);
  return {root,wheels,doors,body,bar};
}

/* ================= PRZESZKODY I ZNAJDŹKI ================= */
export function makeObstacle(kind:string):THREE.Object3D{
  const P:()=>Part[]=()=>{
    switch(kind){
      case 'bela': return [cyl(0xd9b24a,[0,.6,0],.65,1.7,[0,0,Math.PI/2]),torus(0x9a7a20,[.4,.6,0],[.62,.62,.2],[0,Math.PI/2,0]),torus(0x9a7a20,[-.4,.6,0],[.62,.62,.2],[0,Math.PI/2,0]),ball(0xffffff,[0,1.22,0],[.7,.14,.4])];
      case 'dziura': return [cyl(0x0a0a0c,[0,.02,0],1.1,.04),torus(0x34343a,[0,.03,0],[1.1,1.1,.25],[Math.PI/2,0,0]),rock(0x55555c,[1,.1,.5],.22),rock(0x55555c,[-.9,.1,-.7],.18)];
      case 'krowa': return [box(0xf2f2f2,[0,1,0],[1.9,.9,.85]),box(0x1a1a1a,[.3,1.15,0],[.6,.66,.88]),box(0x1a1a1a,[-.6,.9,0],[.34,.5,.88]),box(0xf2f2f2,[1.15,1.4,0],[.55,.55,.55]),box(0xe8a0a0,[1.45,1.3,0],[.2,.3,.45]),cyl(0x222222,[.6,.3,.25],.11,.62),cyl(0x222222,[.6,.3,-.25],.11,.62),cyl(0x222222,[-.65,.3,.25],.11,.62),cyl(0x222222,[-.65,.3,-.25],.11,.62),cone(0xd8c8a0,[1.15,1.8,.2],.06,.22),cone(0xd8c8a0,[1.15,1.8,-.2],.06,.22)];
      case 'bariera': { const p:Part[]=[box(0xf0f0f0,[0,.65,0],[3.2,.45,.2]),box(0x55555c,[1.3,.25,0],[.16,.5,.5]),box(0x55555c,[-1.3,.25,0],[.16,.5,.5])]; for(let i=0;i<5;i++) p.push(box(0xd8261c,[-1.3+i*.65,.65,0],[.3,.47,.22],[0,0,.35])); return p; }
      case 'pacholek': return [cone(0xff6a10,[0,.55,0],.35,1.05),cyl(0xffffff,[0,.55,0],.2,.16),box(0x222222,[0,.04,0],[.8,.08,.8])];
      case 'klody': return [cyl(0x6a4526,[0,.35,0],.38,3.3,[0,0,Math.PI/2]),cyl(0x7a522e,[.3,.82,.1],.24,1.9,[0,0,Math.PI/2+.1]),cyl(0xd9b98a,[1.66,.35,0],.3,.04,[0,0,Math.PI/2]),cyl(0xd9b98a,[-1.66,.35,0],.3,.04,[0,0,Math.PI/2])];
      case 'auto': return [box(0x7a8fb0,[0,.65,0],[2.5,.6,1.3]),box(0x6a7fa0,[-.2,1.2,0],[1.3,.55,1.2]),box(0x22384a,[-.2,1.2,0],[1.32,.38,1.1]),cyl(0x151515,[.85,.35,.62],.32,.2,[Math.PI/2,0,0]),cyl(0x151515,[-.85,.35,.62],.32,.2,[Math.PI/2,0,0]),cyl(0x151515,[.85,.35,-.62],.32,.2,[Math.PI/2,0,0]),cyl(0x151515,[-.85,.35,-.62],.32,.2,[Math.PI/2,0,0]),ball(0xffffff,[-.2,1.52,0],[.75,.14,.65])];
      case 'mur': { const p:Part[]=[box(0xf2f2f2,[0,.62,0],[18,.36,.3]),box(0x44464e,[9.1,.6,0],[.6,1.2,.6]),box(0x44464e,[-9.1,.6,0],[.6,1.2,.6]),box(0xffd020,[0,.08,0],[17.6,.06,.9])]; for(let i=0;i<14;i++) p.push(box(0xd8261c,[-8.4+i*1.3,.62,0],[.6,.38,.32])); return p; }
      case 'fala': { const p:Part[]=[box(0x2a9ad8,[0,.45,0],[18,.9,.55])]; for(let i=0;i<24;i++){ const x=-8.6+i*.75; p.push(ball(i%2?0x8fdcff:0xeaf8ff,[x,.9+(i%3)*.08,0],[.55,.28,.45])); } return p; }
      case 'kula': return [ball(0x8d9096,[0,.8,0],.85),torus(0x6a6d73,[0,.8,0],[.8,.8,.3])];
      case 'bloto': return [cyl(0x3a2a14,[0,.02,0],1.4,.04),cyl(0x4a3a1c,[.3,.04,.2],.7,.04),ball(0x4a3a1c,[-.4,.08,-.3],[.2,.1,.2])];
      case 'beczka': return [cyl(0xb8321f,[0,.65,0],.6,1.3),torus(0x333333,[0,1.05,0],[.6,.6,.25],[Math.PI/2,0,0]),torus(0x333333,[0,.25,0],[.6,.6,.25],[Math.PI/2,0,0]),box(0xffd020,[0,.65,-.6],[.45,.45,.04],[0,0,.78])];
      default: return [box(0xff00ff,[0,.5,0],[1,1,1])];
    }
  };
  const m=mesh(cached('obs:'+kind,P)), g=new THREE.Group();
  return useCustom('przeszkoda-'+kind,g,[m])?g:m;
}
export function makeHammers():THREE.Group{
  const g=new THREE.Group(); const geo=cached('hammer',()=>[box(0x8a5a2a,[1.2,0,0],[1.6,.16,.16]),box(0xc9ced6,[2.2,0,0],[.6,.7,1.1]),box(0xffe040,[2.2,0,0],[.66,.2,1.16])]);
  for(const a of [0,Math.PI]){ const h=mesh(geo,mat,false); h.rotation.y=a; g.add(h); }
  g.position.y=1.1; return g;
}
export const PICKUP_INFO:Record<string,{c:number;name:string}>={hp:{c:0xff4060,name:'Apteczka (pierogi)'},ammo:{c:0xffc040,name:'Amunicja'},nitro:{c:0x40a0ff,name:'Paliwo na szarże'},bomb:{c:0xd040ff,name:'+1 Bombka'},shield:{c:0x40ffe0,name:'Tarcza z pokrywki'},quad:{c:0xa050ff,name:'Poczwórny chrzan!'},frenzy:{c:0xff8020,name:'Szał: bez przeładowania!'},slow:{c:0xc0f0ff,name:'Zamrażarka!'},mlot:{c:0xffe040,name:'RĘKA JAK MŁOT — motor bije sam!'}};
export function makePickup(kind:string):THREE.Object3D{
  const info=PICKUP_INFO[kind]||PICKUP_INFO.ammo, c=info.c;
  const icon:Record<string,Part[]>={
    hp:[box(c,[0,0,0],[.72,.24,.24]),box(c,[0,0,0],[.24,.72,.24])],
    ammo:[cyl(c,[-.22,0,0],.11,.55),cyl(c,[.08,0,0],.11,.55),cyl(c,[.38,0,0],.11,.55),cone(0xb06020,[-.22,.38,0],.11,.2),cone(0xb06020,[.08,.38,0],.11,.2),cone(0xb06020,[.38,.38,0],.11,.2)],
    mlot:[box(0x8a5a2a,[0,-.15,0],[.16,.8,.16]),box(c,[0,.35,0],[.85,.4,.4])],
    bomb:[ball(c,[0,-.06,0],.38),cyl(0xffd040,[0,.36,0],.13,.14),torus(0xffd040,[0,.48,0],.09)],
  };
  const g=new THREE.Group();
  g.add(mesh(cached('pick:'+kind,()=>icon[kind]||[rock(c,[0,0,0],.42)]),glowMat,false));
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.75,.05,6,24),new THREE.MeshBasicMaterial({color:c,toneMapped:false})); ring.rotation.x=Math.PI/2; ring.position.y=-.65; g.add(ring);
  return g;
}
