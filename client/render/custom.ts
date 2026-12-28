/// <reference types="vite/client" />
// Własne modele 3D: plik client/modele/<nazwa>.glb zastępuje model z gry (patrz client/modele/PRZECZYTAJ.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const FILES=import.meta.glob('../modele/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const CONFIG=Object.values(import.meta.glob('../modele/ustawienia.json',{eager:true,import:'default'}))[0] as Record<string,{obrot?:number;skala?:number;wyzej?:number}>|undefined;
const models=new Map<string,THREE.Object3D>();
for(const [path,url] of Object.entries(FILES)){
  const name=path.split('/').pop()!.replace(/\.glb$/i,'').toLowerCase();
  new GLTFLoader().load(url,g=>{ g.scene.traverse(o=>{ if((o as THREE.Mesh).isMesh){ o.castShadow=true; o.receiveShadow=true; } }); models.set(name,g.scene); },undefined,()=>console.warn('Nie mogę wczytać modelu:',name));
}
/** Wstawia własny model w miejsce wbudowanych brył, dopasowując wielkość. Zwraca false, gdy brak pliku. */
export function useCustom(name:string,parent:THREE.Object3D,replaced:THREE.Mesh[],center=false){
  const src=models.get(name); if(!src) return false;
  const want=new THREE.Box3();
  for(const m of replaced){ m.geometry.computeBoundingBox(); want.union(m.geometry.boundingBox!.clone().translate(m.position)); }
  const cfg=CONFIG?.[name]||{}, turn=new THREE.Group(), model=clone(src); model.rotation.y+=(cfg.obrot||0)*Math.PI/180; turn.add(model);
  const have=new THREE.Box3().setFromObject(turn), a=want.getSize(new THREE.Vector3()), b=have.getSize(new THREE.Vector3());
  const k=Math.max(a.x,a.y,a.z)/(Math.max(b.x,b.y,b.z)||1)*(cfg.skala||1);
  const from=have.getCenter(new THREE.Vector3()), to=want.getCenter(new THREE.Vector3());
  turn.scale.setScalar(k);
  turn.position.set(to.x-from.x*k,(center?to.y-from.y*k:want.min.y-have.min.y*k)+(cfg.wyzej||0),to.z-from.z*k);
  parent.add(turn);
  for(const m of replaced) m.visible=false;
  return true;
}
