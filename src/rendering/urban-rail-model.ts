import * as THREE from 'three';
import {paintMaterial,realisticTexture} from './realistic-materials.ts';
import type { RailPose } from '../core/rail-operator.ts';
import type { UrbanKind } from '../core/urban-rail.ts';
const box=new THREE.BoxGeometry(1,1,1);
type Part=[number,number,number,number,number,number];
/** Full-height windows, working platform doors, two tram or three metro coaches. */
export class UrbanRailModel{
 readonly body=new THREE.Group();
 private readonly panels:{mesh:THREE.Mesh;z:number;d:number;side:number}[]=[];
 constructor(kind:UrbanKind){
   const count=kind==='tram'?2:3,shell:Part[]=[],window:Part[]=[],floor:Part[]=[],seat:Part[]=[],accent:Part[]=[],lights:Part[]=[],rails:Part[]=[];
   const color=kind==='tram'?0xe5b439:0x337dad,mat=new THREE.MeshLambertMaterial({color:0xc2cbce});
   for(let i=0;i<count;i++){
     const z=(i-(count-1)/2)*16;
     shell.push([0,1.28,z,2.7,.2,15.2],[0,-1.18,z,2.7,.2,15.2]);
     floor.push([0,-1.02,z,2.5,.1,15]);
     for(const side of [-1,1]){rails.push([side*.62,.98,z,.045,.045,13.8]);for(const d of [-4.15,0,4.15])rails.push([side*.49,0,z+d,.045,2,.045]);}
     for(const side of [-1,1]){
       const x=side*1.3;
       for(const [a,b] of [[-7.6,-5.7],[-4.3,4.3],[5.7,7.6]]){
         shell.push([x,-.55,z+(a+b)/2,.12,1.1,b-a],[x,1.1,z+(a+b)/2,.12,.25,b-a]);
         accent.push([x*1.02,-.35,z+(a+b)/2,.025,.18,b-a]);
       }
       for(const d of [-3.15,-1.05,1.05,3.15]){
         window.push([x,.53,z+d,.025,.95,1.9]);
         seat.push([side*.88,-.54,z+d,.65,.25,.7],[side*1.1,-.06,z+d,.16,.85,.7]);
       }
       for(const d of [-6.65,6.65])shell.push([x,.52,z+d,.12,.95,1.9]);
       for(const d of [-5,5]){
         shell.push([x,1.03,z+d,.12,.25,1.4]);
         for(const split of [-1,1]){
           const p=new THREE.Mesh(box,mat),position=z+d+split*.35;
           p.scale.set(.07,2.05,.7);p.position.set(x*1.045,-.025,position);this.body.add(p);this.panels.push({mesh:p,z:position,d:split,side});
         }
       }
     }
     for(const end of [-1,1]){
       if(i===0&&end===-1||i===count-1&&end===1){
         shell.push([0,-.55,z+end*7.52,2.7,1.1,.16],[0,1.12,z+end*7.52,2.7,.25,.16]);
         window.push([0,.53,z+end*7.52,2.45,1.05,.035]);floor.push([0,-.43,z+end*6.92,2.4,.35,.8]);
         for(const d of [-1,1])lights.push([d*.97,-.45,z+end*7.63,.32,.2,.04]);
       }else for(const d of [-1,1])shell.push([d*.95,.03,z+end*7.52,.8,2.1,.16]);
     }
     if(i<count-1){floor.push([0,-1.02,z+8,1.5,.1,.8]);shell.push([0,1.28,z+8,1.5,.2,.8]);}
     lights.push([0,1.15,z,.2,.055,13]);
   }
   const batch=(parts:Part[],material:THREE.Material)=>{const mesh=new THREE.InstancedMesh(box,material,parts.length),dummy=new THREE.Object3D();
     parts.forEach(([x,y,z,w,h,l],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,l);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();this.body.add(mesh);};
   batch(shell,paintMaterial(color));batch(rails,new THREE.MeshStandardMaterial({color:0xd8be76,roughness:.45,metalness:.35}));batch(window,new THREE.MeshBasicMaterial({color:0xadd6e3,transparent:true,opacity:.32,depthWrite:false}));
   batch(floor,new THREE.MeshLambertMaterial({color:0x647780}));batch(seat,new THREE.MeshStandardMaterial({color:0x527b99,map:realisticTexture('seat'),roughness:.92}));
   batch(accent,new THREE.MeshLambertMaterial({color:0xf2eee5}));batch(lights,new THREE.MeshBasicMaterial({color:0xfff0ce}));
   // Pantograph silhouettes distinguish the surface Stadtbahn.
   if(kind==='tram'){const p=new THREE.Mesh(box,new THREE.MeshLambertMaterial({color:0x35444b}));p.position.set(0,1.65,0);p.scale.set(.25,.55,2);this.body.add(p);}
   this.body.visible=false;
 }
 update(p:RailPose|undefined,origin:number){
   this.body.visible=!!p;if(!p)return;
   this.body.position.set(p.x,p.y,origin-p.progress);this.body.rotation.y=p.yaw;
   for(const panel of this.panels)panel.mesh.position.z=panel.z+panel.d*.71*(panel.side===-p.direction?p.doors:0);
 }
}
