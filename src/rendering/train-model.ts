import * as THREE from 'three';
import {paintMaterial,realisticTexture} from './realistic-materials.ts';
import { CITY_TRAIN_LENGTH, CITY_TRAIN_SERVICES, type CityTrainPose } from '../core/city-station.ts';

const liveries=[0x275d8f,0xa42f3a,0x3c8474,0x315e9d,0xad7539,0x7b426d];
const box=new THREE.BoxGeometry(1,1,1);
interface Part {x:number;y:number;z:number;w:number;h:number;l:number}
/** Five coaches with real doorway and window openings, an interior and sliding doors. */
export class TrainModel {
  readonly body=new THREE.Group();
  private readonly doorPanels:{mesh:THREE.Mesh;z:number;direction:number;side:number}[]=[];
  private readonly track:number;
  constructor(track:number){
    this.track=track;
    const shell:Part[]=[],stripe:Part[]=[],windows:Part[]=[],gear:Part[]=[],lights:Part[]=[],seats:Part[]=[],interior:Part[]=[],rack:Part[]=[];
    const color=liveries[(track-1)%liveries.length],type=CITY_TRAIN_SERVICES[track-1].type;
    const doorMaterial=new THREE.MeshLambertMaterial({color:type==='InterCity'?0xe6e9eb:0x738b99});
    const add=(a:Part[],x:number,y:number,z:number,w:number,h:number,l:number)=>a.push({x,y,z,w,h,l});
    for(let i=0;i<5;i++){
      const z=(i-2)*15.8;
      add(shell,0,1.26,z,3.2,.18,14.8);
      add(shell,0,-1.16,z,3.2,.18,14.8);
      for(const end of [-1,1]){
        if(i===0&&end===-1||i===4&&end===1){
          add(shell,0,-.55,z+end*7.32,3.2,1.1,.16);
          add(shell,0,1.13,z+end*7.32,3.2,.23,.16);
          for(const d of [-1,1])add(shell,d*1.47,.55,z+end*7.32,.25,1.1,.16);
          add(windows,0,.55,z+end*7.32,.02+2.67,1.06,.04);
          add(gear,0,-.48,z+end*6.9,2.85,.35,.72);
        }
        else {for(const side of [-1,1])add(shell,side*1.14,.06,z+end*7.32,.92,2.25,.16);add(shell,0,1.12,z+end*7.32,1.36,.18,.16);}
      }
      add(interior,0,-1.045,z,2.98,.07,14.5);
      for(const side of [-1,1]){add(rack,side*1.18,.98,z,.55,.055,10.4);for(const d of [-4.7,0,4.7])add(rack,side*1.4,.85,z+d,.04,.48,.045);}
      for(const side of [-1,1])for(const d of [-4.5,-1.5,1.5,4.5])add(interior,side*1.06,-.40,z+d,.65,.05,.38);
      for(const x of [-1.57,1.57]){
        // Reserve full-height door apertures and separate the glazed window band.
        const sideSegments=[[-7.4,-6.68],[-5.32,5.32],[6.68,7.4]];
        for(const [a,b] of sideSegments){
          add(shell,x,-.56,z+(a+b)/2,.12,1.15,b-a);
          add(shell,x,1.1,z+(a+b)/2,.12,.17,b-a);
          add(stripe,x*1.022,-.52,z+(a+b)/2,.035,.23,b-a);
        }
        for(const [a,b] of [sideSegments[0],sideSegments[2]])add(shell,x,.55,z+(a+b)/2,.12,.83,b-a);
        let start=-5.32;
        for(const d of [-3.6,-1.2,1.2,3.6]){
          const a=d-.93,b=d+.93;
          add(shell,x,.55,z+(start+a)/2,.12,.83,a-start);
          add(windows,x,.55,z+d,.025,.83,1.86);
          start=b;
          add(seats,x*.66,-.55,z+d,.75,.22,.67);
          add(seats,x*.66,-.08,z+d+.31,.75,.82,.16);
        }
        add(shell,x,.55,z+(start+5.32)/2,.12,.83,5.32-start);
        for(const d of [-6,6]){
          add(shell,x,1.04,z+d,.12,.25,1.36);
          for(const direction of [-1,1]){
            const mesh=new THREE.Mesh(box,doorMaterial),center=z+d+direction*.34;
            mesh.position.set(x*1.025,-.03,center);
            mesh.scale.set(.065,2.02,.68);
            this.body.add(mesh);this.doorPanels.push({mesh,z:center,direction,side:Math.sign(x)});
          }
        }
      }
      for(const d of [-5,5])add(gear,0,-1.17,z+d,2.65,.25,2.2);
      if(i<4){add(gear,0,-1.13,z+7.9,1.5,.15,1);add(interior,0,-1.045,z+7.9,1.36,.07,1);add(shell,0,1.26,z+7.9,1.6,.18,1);for(const d of [-1,1])add(shell,d*.72,.07,z+7.9,.12,2.2,1);}
      add(lights,0,1.15,z,.26,.045,12.5);
    }
    for(const d of [-1,1]){
      add(windows,0,.55,d*39.015,2.55,.88,.04);
      for(const x of [-1.05,1.05])add(lights,x,-.45,d*39.025,.34,.23,.04);
    }
    const batch=(parts:Part[],material:THREE.Material)=>{
      const mesh=new THREE.InstancedMesh(box,material,parts.length),dummy=new THREE.Object3D();
      parts.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.h,p.l);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
      mesh.computeBoundingSphere();this.body.add(mesh);
    };
    batch(shell,paintMaterial(color));
    batch(rack,new THREE.MeshStandardMaterial({color:0xaeb9bf,metalness:.38,roughness:.42}));
    batch(stripe,new THREE.MeshLambertMaterial({color:type==='CityExpress'?0xf0bd51:0xe9ecee}));
    batch(windows,new THREE.MeshBasicMaterial({color:0x9ec1d2,transparent:true,opacity:.25,depthWrite:false}));
    batch(seats,new THREE.MeshStandardMaterial({color:type==='Regional'?0x527698:0x926779,map:realisticTexture('seat'),roughness:.96}));
    batch(interior,new THREE.MeshLambertMaterial({color:0x899796}));
    batch(gear,new THREE.MeshLambertMaterial({color:0x333a40}));
    batch(lights,new THREE.MeshBasicMaterial({color:0xfff0cc}));
    this.body.visible=false;
  }
  update(train:CityTrainPose|undefined,origin:number):void {
    this.body.visible=!!train;if(!train)return;
    this.body.position.set(train.x,train.y,origin-train.progress);
    this.body.rotation.y=train.yaw;this.body.scale.z=train.length/CITY_TRAIN_LENGTH;
    // Open only the platform-facing side. World progress grows in negative Z.
    const platformSide=this.track===6||this.track%2===1?1:-1;
    const localSide=-platformSide*train.direction;
    for(const panel of this.doorPanels)panel.mesh.position.z=panel.z+panel.direction*.69*(panel.side===localSide?train.doors:0);
  }
}
