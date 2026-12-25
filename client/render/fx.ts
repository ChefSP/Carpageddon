import * as THREE from 'three';

interface Pt { p:THREE.Vector3; v:THREE.Vector3; life:number; max:number; size:number; g:number; grow:number; }
class Pool {
  mesh:THREE.InstancedMesh; private list:(Pt|null)[]; private next=0; private m=new THREE.Matrix4(); private c=new THREE.Color(); private q=new THREE.Quaternion(); private s=new THREE.Vector3();
  constructor(geo:THREE.BufferGeometry,mat:THREE.Material,private n:number){
    this.mesh=new THREE.InstancedMesh(geo,mat,n); this.mesh.frustumCulled=false; this.list=Array(n).fill(null);
    for(let i=0;i<n;i++){ this.mesh.setMatrixAt(i,this.m.makeScale(0,0,0)); this.mesh.setColorAt(i,this.c.set(0xffffff)); }
  }
  add(x:number,y:number,z:number,vx:number,vy:number,vz:number,color:number,life:number,size:number,g=0,grow=0){
    const i=this.next; this.next=(this.next+1)%this.n;
    this.list[i]={p:new THREE.Vector3(x,y,z),v:new THREE.Vector3(vx,vy,vz),life,max:life,size,g,grow};
    this.mesh.setColorAt(i,this.c.set(color)); this.mesh.instanceColor!.needsUpdate=true;
  }
  update(dt:number,scroll:number){
    for(let i=0;i<this.n;i++){
      const t=this.list[i]; if(!t) continue;
      t.life-=dt;
      if(t.life<=0){ this.list[i]=null; this.mesh.setMatrixAt(i,this.m.makeScale(0,0,0)); continue; }
      t.v.y-=t.g*dt; t.p.addScaledVector(t.v,dt); t.p.z-=scroll*dt;
      if(t.p.y<.05&&t.g){ t.p.y=.05; t.v.y*=-.35; t.v.x*=.8; t.v.z*=.8; }
      const k=t.life/t.max, sz=t.size*(t.grow?1+(1-k)*t.grow:1)*Math.min(1,k*2.2);
      this.m.compose(t.p,this.q.setFromAxisAngle(this.s.set(.5,.7,.5).normalize(),t.life*6+i),this.s.set(sz,sz,sz)); this.mesh.setMatrixAt(i,this.m);
    }
    this.mesh.instanceMatrix.needsUpdate=true;
  }
}
const R=(a:number)=>(Math.random()-.5)*2*a;

export class Effects {
  private spark:Pool; private debris:Pool; private smoke:Pool; private rings:{m:THREE.Mesh;life:number;max:number;r:number}[]=[]; private bolts:{l:THREE.Line;life:number}[]=[]; private flashes:{l:THREE.PointLight;life:number}[]=[]; private fi=0;
  shake=0; quality=1;
  constructor(private scene:THREE.Scene){
    this.spark=new Pool(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial({toneMapped:false}),1400);
    this.debris=new Pool(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({flatShading:true}),600);
    this.smoke=new Pool(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({transparent:true,opacity:.42,depthWrite:false,flatShading:true}),500);
    scene.add(this.spark.mesh,this.debris.mesh,this.smoke.mesh);
    for(let i=0;i<4;i++){ const l=new THREE.PointLight(0xffaa44,0,22,1.6); scene.add(l); this.flashes.push({l,life:0}); }
  }
  private n(k:number){ return Math.ceil(k*this.quality); }
  flash(x:number,y:number,z:number,color:number,power:number){ const f=this.flashes[this.fi++%4]; f.l.position.set(x,y,z); f.l.color.set(color); f.l.intensity=power; f.life=.18; }
  sparks(x:number,y:number,z:number,color:number,count:number,speed=8,size=.09){ for(let i=0;i<this.n(count);i++) this.spark.add(x,y,z,R(speed),Math.random()*speed,R(speed),color,.2+Math.random()*.35,size,18); }
  blood(x:number,y:number,z:number,color:number,big=1){ // zamiast krwi: łuski i galareta
    for(let i=0;i<this.n(14*big);i++) this.debris.add(x,y,z,R(6*big),2+Math.random()*7,R(6*big),i%3?color:0xffe9b0,.6+Math.random()*.6,(.08+Math.random()*.1)*Math.sqrt(big),22);
  }
  puff(x:number,y:number,z:number,color:number,size=.3,life=.9){ this.smoke.add(x+R(.3),y,z+R(.3),R(.8),1+Math.random(),R(.8)-3,color,life,size,0,2.2); }
  trail(x:number,y:number,z:number,color:number,size:number,life=.18){ this.spark.add(x,y,z,R(.3),R(.3),R(.3),color,life,size); }
  explosion(x:number,y:number,z:number,r:number){
    const k=r/4;
    for(let i=0;i<this.n(28*k);i++){ this.spark.add(x,y,z,R(9*k),R(9*k)+3,R(9*k),[0xffe070,0xff8a20,0xff4010,0xffffff][i%4],.18+Math.random()*.4,(.2+Math.random()*.3)*Math.min(2,k),6); }
    for(let i=0;i<this.n(12*k);i++) this.smoke.add(x+R(r*.35),y+R(.6),z+R(r*.35),R(3),1.5+Math.random()*3,R(3),i%2?0x444048:0x77707a,.8+Math.random(),.5*Math.min(2,k),0,2);
    for(let i=0;i<this.n(10*k);i++) this.debris.add(x,y,z,R(11),4+Math.random()*9,R(11),0x2a2a30,1+Math.random(),.12+Math.random()*.2,24);
    this.ring(x,.2,z,r,0xffc060,.35); this.flash(x,y+1,z,0xff9030,60*k);
  }
  wreck(x:number,y:number,z:number,color=0x8890a0){ for(let i=0;i<this.n(30);i++) this.debris.add(x+R(1.2),y+R(1),z+R(2.5),R(12),5+Math.random()*11,R(12),i%3?color:0x202228,1.4+Math.random(),.25+Math.random()*.55,24); }
  ring(x:number,y:number,z:number,r:number,color:number,life:number){
    const m=new THREE.Mesh(new THREE.RingGeometry(.85,1,40),new THREE.MeshBasicMaterial({color,transparent:true,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));
    m.rotation.x=-Math.PI/2; m.position.set(x,y,z); this.scene.add(m); this.rings.push({m,life,max:life,r});
  }
  bolt(a:THREE.Vector3,b:THREE.Vector3,color=0x9ff0ff){
    const pts=[a]; for(let i=1;i<8;i++) pts.push(a.clone().lerp(b,i/8).add(new THREE.Vector3(R(.45),R(.45),R(.45)))); pts.push(b);
    const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color,toneMapped:false})); this.scene.add(l); this.bolts.push({l,life:.12});
    this.sparks(b.x,b.y,b.z,color,6,5);
  }
  update(dt:number,scroll:number){
    this.spark.update(dt,scroll*.3); this.debris.update(dt,scroll*.55); this.smoke.update(dt,scroll*.4);
    this.rings=this.rings.filter(r=>{ r.life-=dt; const k=1-r.life/r.max; r.m.scale.setScalar(Math.max(.1,k*r.r)); (r.m.material as THREE.MeshBasicMaterial).opacity=1-k; if(r.life>0) return true; this.scene.remove(r.m); r.m.geometry.dispose(); (r.m.material as THREE.Material).dispose(); return false; });
    this.bolts=this.bolts.filter(b=>{ if((b.life-=dt)>0) return true; this.scene.remove(b.l); b.l.geometry.dispose(); (b.l.material as THREE.Material).dispose(); return false; });
    for(const f of this.flashes){ if(f.life>0){ f.life-=dt; if(f.life<=0) f.l.intensity=0; else f.l.intensity*=.86; } }
    this.shake=Math.max(0,this.shake-dt*2.2);
  }
}
