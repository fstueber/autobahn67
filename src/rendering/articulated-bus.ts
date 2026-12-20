import * as THREE from 'three';
import type { Car } from '../physics/car.ts';
import { ARTICULATED_REAR as rear } from '../core/vehicle.ts';

/** Trailing body follows the actual second rigid body, including in mirrors.
 * The flexible-looking shroud covers the hinge; it does not drive physics. */
export class ArticulatedBusModel {
  private readonly body=new THREE.Group();
  private readonly shroud=new THREE.Group();
  private readonly accent=new THREE.MeshLambertMaterial({color:0x187d91});
  private readonly hinge=new THREE.Vector3();
  private readonly rearPassengers:THREE.Group[]=[];
  constructor(scene:THREE.Scene){
    const box=new THREE.BoxGeometry(1,1,1),paint=new THREE.MeshLambertMaterial({color:0xe9e5d7}),dark=new THREE.MeshLambertMaterial({color:0x30363b}),glass=new THREE.MeshLambertMaterial({color:0x789eaf,transparent:true,opacity:.32,depthWrite:false}),red=new THREE.MeshBasicMaterial({color:0xc52c28}),seat=new THREE.MeshLambertMaterial({color:0x38677e}),skin=new THREE.MeshLambertMaterial({color:0xcfa88c});
    const part=(material:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number,parent:THREE.Object3D=this.body)=>{const m=new THREE.Mesh(box,material);m.position.set(x,y,z);m.scale.set(w,h,l);parent.add(m);return m;};
    const L=rear.halfLength*2;
    part(paint,0,-1.15,0,2.55,.32,L);part(paint,0,1.26,0,2.55,.18,L);
    part(paint,0,-.8,rear.halfLength,2.55,.65,.1);part(glass,0,.24,rear.halfLength,2.45,1.15,.06);
    for(const side of [-1,1]){
      part(this.accent,side*1.24,-.75,0,.08,.75,L);part(paint,side*1.24,.95,0,.08,.3,L);
      for(let z=-2.2;z<2.6;z+=1.1){part(glass,side*1.24,.22,z,.035,1.15,1.03);part(dark,side*1.24,.18,z-.55,.09,1.65,.08);part(seat,side*.8,-.72,z,.63,.18,.55);part(seat,side*.8,-.38,z+.25,.63,.68,.12);
        const person=new THREE.Group();person.position.set(side*.8,-.1,z);part(this.accent,0,0,0,.37,.53,.27,person);part(skin,0,.4,0,.24,.25,.23,person);this.body.add(person);this.rearPassengers.push(person);}
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.28,16),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.08,-1.3,rear.axleZ);this.body.add(wheel);
      part(red,side*.95,-.65,rear.halfLength+.06,.22,.24,.06);
    }
    const rubber=new THREE.MeshLambertMaterial({color:0x34383b});
    const accordion=new THREE.Mesh(new THREE.CylinderGeometry(1.13,1.13,2.45,16),rubber);this.shroud.add(accordion);
    for(let i=0;i<8;i++){const ring=new THREE.Mesh(new THREE.CylinderGeometry(1.16,1.16,.045,16),dark);ring.position.y=-1.05+i*.3;this.shroud.add(ring);}
    this.body.visible=this.shroud.visible=false;scene.add(this.body,this.shroud);
  }
  update(car:Car,line:string|undefined,passengers:number):void {
    this.body.visible=this.shroud.visible=!!car.rear;if(!car.rear)return;
    this.accent.color.setHex(line==='302'?0xa85132:0x187d91);
    const p=car.rear.body.translation(),q=car.rear.body.rotation();this.body.position.set(p.x,p.y,p.z);this.body.quaternion.set(q.x,q.y,q.z,q.w);
    this.rearPassengers.forEach((v,i)=>v.visible=i<Math.max(0,passengers-15));
    this.shroud.position.copy(this.body.position).add(this.hinge.set(0,0,rear.anchorZ).applyQuaternion(this.body.quaternion));this.shroud.quaternion.copy(this.body.quaternion);
  }
}
