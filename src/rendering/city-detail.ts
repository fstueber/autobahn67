import * as THREE from 'three';
import {seededRandom} from '../core/scenery.ts';
import type {RuralBox} from '../core/rural-road.ts';
import {realisticTexture} from './realistic-materials.ts';

const geometry=new THREE.BoxGeometry(1,1,1);
const dummy=new THREE.Object3D();
const styles=['glass','stone','brick','residential'] as const;
export type FacadeStyle=typeof styles[number];
export function facadeStyle(box:Pick<RuralBox,'id'|'height'>):FacadeStyle{
 let hash=0;for(const c of box.id)hash=(Math.imul(hash,31)+c.charCodeAt(0))|0;
 return box.height>95?'glass':box.height<35?'residential':styles[Math.abs(hash)%3];
}
const cache=new Map<string,THREE.MeshStandardMaterial>();
const maps=new Map<string,THREE.CanvasTexture>();
let facadeLight=1;
function facadeTexture(kind:FacadeStyle,light:boolean):THREE.CanvasTexture{
 const key=kind+':'+light;const existing=maps.get(key);if(existing)return existing;
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d')!,rng=seededRandom(91+styles.indexOf(kind));
 const wall=kind==='glass'?'#415966':kind==='stone'?'#c2bbb0':kind==='brick'?'#9d7160':'#d7cdbb';
 ctx.fillStyle=light?'#000':wall;ctx.fillRect(0,0,256,256);
 for(let j=0;j<4;j++)for(let i=0;i<4;i++){
  const x=i*64,y=j*64,lit=rng()<.38;
  if(light){if(lit){ctx.fillStyle=rng()>.5?'#ffcf85':'#e5e3b8';ctx.fillRect(x+6,y+5,52,43);ctx.fillStyle='#25231f';ctx.fillRect(x+31,y+5,2,43);}continue;}
  if(kind==='brick'){ctx.fillStyle='#805b50';for(let k=0;k<8;k++){ctx.fillRect(x,y+k*8,64,1);ctx.fillRect(x+(k%2?16:32),y+k*8,1,8);}}
  const a=kind==='glass'?3:kind==='residential'?13:8,w=64-a*2;
  ctx.fillStyle='#303c43';ctx.fillRect(x+a-2,y+5,w+4,46);
  const g=ctx.createLinearGradient(x,y,x+64,y+46);g.addColorStop(0,kind==='glass'?'#90b8cc':'#6d909f');g.addColorStop(.52,'#415b6c');g.addColorStop(1,'#243d50');
  ctx.fillStyle=g;ctx.fillRect(x+a,y+7,w,40);
  ctx.fillStyle='rgba(185,210,220,.28)';ctx.beginPath();ctx.moveTo(x+a,y+7);ctx.lineTo(x+a+w,y+7);ctx.lineTo(x+a,y+32);ctx.fill();
  ctx.fillStyle='#85939b';ctx.fillRect(x+31,y+7,2,40);ctx.fillStyle=kind==='glass'?'#253945':'#a9a49a';ctx.fillRect(x+a-3,y+47,w+6,3);
  if(kind==='residential'||kind==='stone'){ctx.fillStyle='rgba(40,38,34,.22)';ctx.fillRect(x,y+55,64,2);}
 }
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;maps.set(key,t);return t;
}
function material(kind:FacadeStyle,rows:number):THREE.MeshStandardMaterial{
 const key=kind+rows;let mat=cache.get(key);if(mat)return mat;
 const map=facadeTexture(kind,false).clone(),emissiveMap=facadeTexture(kind,true).clone();map.repeat.set(3,rows);emissiveMap.repeat.copy(map.repeat);
 mat=new THREE.MeshStandardMaterial({color:0xffffff,map,emissiveMap,emissive:0xffe6bc,emissiveIntensity:(1-facadeLight)*1.3,roughness:kind==='glass'?.24:.81,metalness:kind==='glass'?.37:.04,envMapIntensity:kind==='glass'?.85:.22});cache.set(key,mat);return mat;
}
export function setFacadeDaylight(light:number){facadeLight=light;for(const m of cache.values())m.emissiveIntensity=(1-light)*1.3;}
const roofMat=new THREE.MeshStandardMaterial({color:0x798188,roughness:.88});
const ventMat=new THREE.MeshStandardMaterial({color:0x66767d,roughness:.65,metalness:.2});
const slabMat=new THREE.MeshStandardMaterial({color:0xada99d,roughness:.9});
const shopGlass=new THREE.MeshStandardMaterial({color:0x456372,metalness:.25,roughness:.24,envMapIntensity:.7});
const steelMat=new THREE.MeshStandardMaterial({color:0x56636b,metalness:.25,roughness:.62});
const roofGreen=new THREE.MeshStandardMaterial({color:0x657d4b,roughness:.96});
const coloredMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8});
export function architecturalDetails(box:Pick<RuralBox,'id'|'height'|'width'|'length'>){
 let seed=0;for(const c of box.id)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
 return {shop:seed%4===0&&box.height>24,roofGarden:seed%7===0&&box.height>22,balcony:facadeStyle(box)==='residential',color:[0x445d68,0x76544c,0x89764c,0x4d705d][seed%4],seed};
}
function batch(group:THREE.Group,parts:{x:number;y:number;z:number;w:number;h:number;l:number;color?:number}[],mat:THREE.Material){
 if(!parts.length)return;const mesh=new THREE.InstancedMesh(geometry,mat,parts.length);
 parts.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.scale.set(v.w,v.h,v.l);dummy.rotation.set(0,0,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(v.color!==undefined)mesh.setColorAt(i,new THREE.Color(v.color));});mesh.computeBoundingSphere();mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
}
/** Vary texture style and storey count, preserving the shared collision footprint. */
export function addDetailedBuildings(group:THREE.Group,boxes:readonly RuralBox[],start:number){
 const by=new Map<string,{material:THREE.Material;parts:{x:number;y:number;z:number;w:number;h:number;l:number;color:number}[]}>();
 const roofs=[],vents=[],balconies=[],railings=[],shopfronts=[],awnings=[],green=[],parapets=[];
 for(const b of boxes){
  const style=facadeStyle(b),rows=Math.max(1,Math.min(14,Math.round(b.height/13))),mat=material(style,rows),key=style+rows;
  const parts=by.get(key)??{material:mat,parts:[]};parts.parts.push({x:b.x,y:b.y,z:start-b.progress,w:b.width,h:b.height,l:b.length,color:0xffffff});by.set(key,parts);
  const detail=architecturalDetails(b),top=b.y+b.height/2,bottom=b.y-b.height/2;
  const z=start-b.progress;
  // Roof machinery, edge parapets and planted terraces remain above the solid footprint.
  for(const d of [-1,1]){
   parapets.push({x:b.x+d*(b.width/2-.17),y:top+.55,z,w:.28,h:.75,l:b.length});
   parapets.push({x:b.x,y:top+.55,z:z+d*(b.length/2-.17),w:b.width,h:.75,l:.28});
  }
  if(detail.roofGarden){green.push({x:b.x,y:top+.39,z,w:b.width*.54,h:.18,l:b.length*.55});
   for(const d of [-1,1])for(const k of [-1,0,1]){
    green.push({x:b.x+k*b.width*.16,y:top+.88,z:z+d*b.length*.22,w:2.4,h:.8,l:1.55});
    parapets.push({x:b.x+k*b.width*.16,y:top+.48,z:z+d*b.length*.22,w:2.7,h:.48,l:1.8});
   }
  }
  if(detail.shop&&bottom<.1){for(const d of [-1,1]){
    for(let k=-2;k<=2;k++){const x=b.x+k*b.width*.15;
     shopfronts.push({x,y:1.55,z:z+d*(b.length/2+.065),w:b.width*.13,h:2.75,l:.12});
     railings.push({x:x-b.width*.07,y:1.55,z:z+d*(b.length/2+.10),w:.13,h:2.85,l:.13});
    }
    awnings.push({x:b.x,y:3.16,z:z+d*(b.length/2+.42),w:b.width*.77,h:.20,l:.85,color:detail.color});
  }}
  roofs.push({x:b.x,y:top+.16,z:start-b.progress,w:b.width+.18,h:.32,l:b.length+.18});
  if(b.height>18)for(const d of [-1,1])vents.push({x:b.x+d*b.width*.21,y:top+.75,z:start-b.progress,w:3.2,h:1.2,l:4});
  if(detail.balcony&&b.height>=14)for(let y=bottom+5;y<Math.min(top-1,bottom+24);y+=3.25)for(const d of [-1,1]){
    balconies.push({x:b.x,y,z:z+d*(b.length/2+.35),w:b.width*.72,h:.17,l:.82});
    railings.push({x:b.x,y:y+.63,z:z+d*(b.length/2+.72),w:b.width*.72,h:.09,l:.07});
    for(let k=-2;k<=2;k++)railings.push({x:b.x+k*b.width*.14,y:y+.35,z:z+d*(b.length/2+.72),w:.055,h:.65,l:.055});
  }
 }
 for(const v of by.values())batch(group,v.parts,v.material);batch(group,roofs,roofMat);batch(group,vents,ventMat);batch(group,balconies,slabMat);batch(group,parapets,slabMat);batch(group,railings,steelMat);batch(group,shopfronts,shopGlass);batch(group,awnings,coloredMat);batch(group,green,roofGreen);
}
const curbMaterial=new THREE.MeshStandardMaterial({color:0xb8b8b2,roughness:.93});
const drainMaterial=new THREE.MeshStandardMaterial({color:0x454b4d,roughness:.72,metalness:.25});
export interface StreetsideDetail {x:number;progress:number;axis:'x'|'progress';side:number;edge:number}
/** Road edge drains that stay in the carriageway, never on a crosswalk. */
export function addRoadDetails(group:THREE.Group,points:readonly StreetsideDetail[],start:number){
 const drains=[],curbs=[];
 for(const p of points){const x=p.x+(p.axis==='progress'?p.side*(p.edge-.34):0),z=start-p.progress-(p.axis==='x'?p.side*(p.edge-.34):0);
  drains.push({x,y:.047,z,w:p.axis==='x'?.62:.33,h:.018,l:p.axis==='x'?.33:.62});
  for(let j=-2;j<=2;j++)curbs.push({x:x+(p.axis==='x'?j*.10:0),y:.058,z:z+(p.axis==='progress'?j*.10:0),w:p.axis==='x'?.035:.33,h:.012,l:p.axis==='x'?.33:.035});
 }
 batch(group,drains,drainMaterial);batch(group,curbs,curbMaterial);
}
