import * as THREE from 'three';
import {seededRandom} from '../core/scenery.ts';
/** Bounded, camera-local snowfall; unlike rain it falls slowly and drifts. */
export class Snowfall{
 readonly mesh:THREE.Points;
 private positions:Float32Array;private rng=seededRandom(8273);
 private last=new THREE.Vector3();private ready=false;
 constructor(scene:THREE.Scene){
  this.positions=new Float32Array(900*3);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));
  this.mesh=new THREE.Points(geometry,new THREE.PointsMaterial({color:0xf4f6fb,size:.13,transparent:true,opacity:.88,depthWrite:false,sizeAttenuation:true}));
  this.mesh.frustumCulled=false;this.mesh.visible=false;scene.add(this.mesh);
 }
 update(camera:THREE.PerspectiveCamera,dt:number,active:boolean,quality:number){
  this.mesh.visible=active;if(!active){this.ready=false;return;}dt=Math.max(0,Math.min(.1,dt));
  const c=camera.position,p=this.positions,dx=this.ready?c.x-this.last.x:1000,dy=this.ready?c.y-this.last.y:1000,dz=this.ready?c.z-this.last.z:1000;
  for(let i=0;i<p.length;i+=3){
   if(!this.ready||Math.abs(dx)+Math.abs(dy)+Math.abs(dz)>30){p[i]=c.x+(this.rng()-.5)*68;p[i+1]=c.y+(this.rng()-.3)*33;p[i+2]=c.z+(this.rng()-.5)*68;}
   p[i]+=dt*(.7+Math.sin(i*.27)*.35);p[i+1]-=dt*(.7+(i%17)*.055);p[i+2]+=.35*dt;
   if(p[i]<c.x-34)p[i]+=68;if(p[i]>c.x+34)p[i]-=68;
   if(p[i+2]<c.z-34)p[i+2]+=68;if(p[i+2]>c.z+34)p[i+2]-=68;
   if(p[i+1]<c.y-9)p[i+1]=c.y+24;
  }
  this.last.copy(c);this.ready=true;this.mesh.geometry.setDrawRange(0,Math.round(900*Math.min(1,Math.max(.35,quality))));this.mesh.geometry.attributes.position.needsUpdate=true;
 }
}
