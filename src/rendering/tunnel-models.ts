import * as THREE from 'three';
import { OPPOSITE_CENTER, roadSlope } from '../core/driving.ts';
import { roadX } from '../core/guardrails.ts';
import { tunnelMesh } from '../core/tunnel-geometry.ts';
import { TUNNEL_CLEARANCE, TUNNEL_LAMP_SPACING, TUNNEL_ROOF, tunnelsNear } from '../core/tunnel.ts';
import { destinationTexture } from './environment.ts';

const concrete = new THREE.MeshLambertMaterial({color:0xb4b5b1,side:THREE.DoubleSide});
const housing = new THREE.MeshLambertMaterial({color:0x555d61});
const luminous = new THREE.MeshBasicMaterial({color:0xfff0cc,toneMapped:false});
const box = new THREE.BoxGeometry(1,1,1);
const board = new THREE.PlaneGeometry(5,1.8);
let sign:THREE.MeshBasicMaterial|undefined;

/** Chunk-owned shell geometry, shared fixtures and instanced lamps. */
export function addTunnelModels(group:THREE.Group,start:number,end:number):void {
  const tunnels=tunnelsNear(start,end);
  if(!tunnels.length)return;
  const mesh=tunnelMesh(start,end,start),geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(mesh.vertices,3));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices,1));geometry.computeVertexNormals();
  const shell=new THREE.Mesh(geometry,concrete);shell.userData.ownsGeometry=true;group.add(shell);
  const fixtures:{progress:number;offset:number}[]=[];
  for(const t of tunnels){
    for(let p=t.start+TUNNEL_LAMP_SPACING/2;p<t.end;p+=TUNNEL_LAMP_SPACING){
      if(p<start||p>=end)continue;
      for(const offset of [0,OPPOSITE_CENTER]) fixtures.push({progress:p,offset});
    }
    // Each portal is owned by the adjacent interior chunk; its sign faces approaching traffic.
    for(const direction of [1,-1] as const){
      const p=direction===1?t.start:t.end;
      if(direction===1?!(p>=start&&p<end):!(p>start&&p<=end))continue;
      sign??=new THREE.MeshBasicMaterial({map:destinationTexture(['TUNNEL','480 m'],true)});
      const center=direction===1?0:OPPOSITE_CENTER;
      const model=new THREE.Mesh(board,sign);
      for(const x of [-2,2]){
        const pole=new THREE.Mesh(box,housing);pole.scale.set(.12,1,.12);
        pole.position.set(roadX(p,center)+x,TUNNEL_ROOF+.5,start-p);group.add(pole);
      }
      model.position.set(roadX(p,center),TUNNEL_ROOF+1.02,start-p+direction*.1);
      model.rotation.y=-Math.atan(roadSlope(p))+(direction===-1?Math.PI:0);group.add(model);
    }
  }
  const bodies=new THREE.InstancedMesh(box,housing,fixtures.length),lamps=new THREE.InstancedMesh(box,luminous,fixtures.length);
  const dummy=new THREE.Object3D();
  fixtures.forEach(({progress:p,offset},i)=>{
    dummy.position.set(roadX(p,offset),TUNNEL_CLEARANCE-.08,start-p);
    dummy.rotation.y=-Math.atan(roadSlope(p));dummy.scale.set(1.05,.16,2.4);dummy.updateMatrix();bodies.setMatrixAt(i,dummy.matrix);
    dummy.position.y-=.10;dummy.scale.set(.72,.045,2.1);dummy.updateMatrix();lamps.setMatrixAt(i,dummy.matrix);
  });
  group.add(bodies,lamps);
}
