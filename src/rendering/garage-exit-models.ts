import * as THREE from 'three';
import { garageExitMesh, garageExitLamps, type ExitPart } from '../core/garage-exit.ts';
const floor=new THREE.MeshLambertMaterial({color:0x575360,emissive:0x181420,side:THREE.DoubleSide});
const wall=new THREE.MeshLambertMaterial({color:0x747080,emissive:0x21182e,side:THREE.DoubleSide});
const mark=new THREE.MeshBasicMaterial({color:0xe9ece6,side:THREE.DoubleSide});
const lampGeometry=new THREE.BoxGeometry(3.8,.12,.32);
const lampMaterial=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
export function addGarageExitModels(group:THREE.Group,start:number,end:number):void {
  for(const part of ['floor','walls','roof','marks'] as ExitPart[]){
    const data=garageExitMesh(start,end,start,part);if(!data.indices.length)continue;
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(data.vertices,3));geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,part==='floor'?floor:part==='marks'?mark:wall);mesh.userData.ownsGeometry=true;group.add(mesh);
  }
  const lamps=garageExitLamps(start,end);if(!lamps.length)return;
  const mesh=new THREE.InstancedMesh(lampGeometry,lampMaterial,lamps.length),dummy=new THREE.Object3D();
  lamps.forEach((lamp,i)=>{dummy.position.set(lamp.x,lamp.y,start-lamp.progress);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new THREE.Color(lamp.color));});group.add(mesh);
}
