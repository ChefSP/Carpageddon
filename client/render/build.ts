// Mini-narzędzie do modelowania: składamy bryły z kolorami i scalamy w jedną geometrię (1 draw call).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3=[number,number,number];
export interface Part { g:THREE.BufferGeometry; c:number; p?:V3; r?:V3; s?:V3|number; }
const unit={
  box:new THREE.BoxGeometry(1,1,1),
  sphere:new THREE.SphereGeometry(1,14,10),
  low:new THREE.IcosahedronGeometry(1,0),
  cyl:new THREE.CylinderGeometry(1,1,1,12),
  cone:new THREE.ConeGeometry(1,1,9),
  torus:new THREE.TorusGeometry(1,.3,6,14),
};
export const box=(c:number,p:V3,s:V3,r?:V3):Part=>({g:unit.box,c,p,s,r});
export const ball=(c:number,p:V3,s:V3|number,r?:V3):Part=>({g:unit.sphere,c,p,s,r});
export const rock=(c:number,p:V3,s:V3|number,r?:V3):Part=>({g:unit.low,c,p,s,r});
export const cyl=(c:number,p:V3,rad:number,h:number,r?:V3):Part=>({g:unit.cyl,c,p,s:[rad,h,rad],r});
export const cone=(c:number,p:V3,rad:number,h:number,r?:V3):Part=>({g:unit.cone,c,p,s:[rad,h,rad],r});
export const torus=(c:number,p:V3,s:V3|number,r?:V3):Part=>({g:unit.torus,c,p,s,r});

export function merge(parts:Part[]):THREE.BufferGeometry{
  const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), col=new THREE.Color();
  const list=parts.map(part=>{
    const g=part.g.index?part.g.toNonIndexed():part.g.clone();
    g.deleteAttribute('uv');
    const s=typeof part.s==='number'?[part.s,part.s,part.s]:part.s||[1,1,1];
    m.compose(new THREE.Vector3(...(part.p||[0,0,0])), q.setFromEuler(e.set(...(part.r||[0,0,0]))), new THREE.Vector3(s[0],s[1],s[2]));
    g.applyMatrix4(m);
    col.set(part.c);
    const n=g.attributes.position.count, a=new Float32Array(n*3);
    for(let i=0;i<n;i++){ a[i*3]=col.r; a[i*3+1]=col.g; a[i*3+2]=col.b; }
    g.setAttribute('color',new THREE.BufferAttribute(a,3));
    return g;
  });
  const out=mergeGeometries(list)!; list.forEach(g=>g.dispose()); return out;
}
export const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.08,flatShading:true});
export const metalMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.75,flatShading:true});
export const glowMat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
export function mesh(geo:THREE.BufferGeometry,material:THREE.Material=mat,shadow=true){ const o=new THREE.Mesh(geo,material); o.castShadow=shadow; o.receiveShadow=shadow; return o; }

const cache=new Map<string,THREE.BufferGeometry>();
export function cached(key:string,make:()=>Part[]){ let g=cache.get(key); if(!g){ g=merge(make()); cache.set(key,g); } return g; }

export function textTexture(lines:string[],bg:string,fg:string,w=512,h=256){
  const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d')!;
  x.fillStyle=bg; x.fillRect(0,0,w,h); x.fillStyle=fg; x.textAlign='center'; x.textBaseline='middle';
  lines.forEach((t,i)=>{ let size=Math.floor(h/(lines.length+.6))*(i?0.65:1); do{ x.font=`900 ${size}px Impact, "Arial Black", sans-serif`; size-=4; }while(x.measureText(t).width>w*.92&&size>10); x.fillText(t,w/2,h*(i+.75)/(lines.length+.5)); });
  const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4; return tex;
}
