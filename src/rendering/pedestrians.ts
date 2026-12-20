import * as THREE from 'three';
import type { Pedestrian } from '../traffic/pedestrians.ts';
/** Small bounded pool of articulated low-poly figures. No external models. */
export class PedestrianModels {
  private readonly pool: {body:THREE.Group;shirt:THREE.MeshLambertMaterial;legs:THREE.Group[];arms:THREE.Group[]}[]=[];
  constructor(scene:THREE.Scene,capacity=48) {
    const box=new THREE.BoxGeometry(1,1,1),skin=new THREE.MeshLambertMaterial({color:0xd2a183}),pants=new THREE.MeshLambertMaterial({color:0x343d4a}),shoe=new THREE.MeshLambertMaterial({color:0x24282b});
    for(let i=0;i<capacity;i++){
      const body=new THREE.Group(),shirt=new THREE.MeshLambertMaterial({color:0x326a91});
      const part=(parent:THREE.Object3D,material:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number)=>{const m=new THREE.Mesh(box,material);m.position.set(x,y,z);m.scale.set(w,h,l);parent.add(m);};
      part(body,shirt,0,1.18,0,.42,.56,.24);part(body,skin,0,1.64,0,.24,.27,.24);
      const legs:THREE.Group[]=[],arms:THREE.Group[]=[];
      for(const side of [-1,1]){
        const leg=new THREE.Group();leg.position.set(side*.105,.92,0);body.add(leg);part(leg,pants,0,-.37,0,.17,.74,.18);part(leg,shoe,0,-.77,-.05,.19,.15,.28);legs.push(leg);
        const arm=new THREE.Group();arm.position.set(side*.27,1.4,0);body.add(arm);part(arm,shirt,0,-.19,0,.13,.38,.14);part(arm,skin,0,-.43,0,.12,.14,.13);arms.push(arm);
      }
      body.visible=false;scene.add(body);this.pool.push({body,shirt,legs,arms});
    }
  }
  update(people:readonly Pedestrian[],origin:number):void {
    this.pool.forEach((m,i)=>{const p=people[i];m.body.visible=!!p;if(!p)return;m.body.position.set(p.x,(p.y??0)+.04,origin-p.progress);m.body.rotation.y=p.yaw;m.shirt.color.setHex(p.color);const angle=p.moving?Math.sin(p.stride*7)*.55:0;m.legs.forEach((leg,j)=>leg.rotation.x=angle*(j?1:-1));m.arms.forEach((arm,j)=>arm.rotation.x=-angle*(j?1:-1));});
  }
}
