import type { FacilityBox } from './service-area.ts';
import { stationProgress, stationWorldOffset, stationDirection } from './road-network.ts';
import { roadX } from './guardrails.ts';
import { roadSlope } from './driving.ts';
export interface WalkPoint { x:number; progress:number }
export interface WalkPose extends WalkPoint { yaw:number; pitch:number; y?:number }
export interface Product { name:string; price:number; color:number; u:number; v:number }
export const PRODUCTS: readonly Product[] = [
  {name:'Mineral water',price:1.8,color:0x64b7e5,u:-1.7,v:-6},
  {name:'Orange juice',price:2.9,color:0xf0a440,u:-1.7,v:-3},
  {name:'Chocolate',price:2.2,color:0x865035,u:-1.7,v:3},
  {name:'Potato chips',price:2.5,color:0xd6a435,u:-1.7,v:6},
  {name:'Sandwich',price:4.5,color:0x87aa61,u:2,v:-6},
  {name:'Coffee',price:3.2,color:0xe2ded0,u:2,v:3},
  {name:'Road atlas',price:8.9,color:0x4a83b6,u:2,v:6},
];
export function kioskPose(id:number) { const progress=stationProgress(id,160); return {x:roadX(progress,stationWorldOffset(id,66)),progress,yaw:-Math.atan(roadSlope(progress))+(stationDirection(id)===-1?Math.PI:0)}; }
export function kioskPoint(id:number,u:number,v:number):WalkPoint {
  const p=kioskPose(id),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return {x:p.x+c*u+s*v,progress:p.progress+s*u-c*v};
}
export function kioskLocal(id:number,p:WalkPoint) { const k=kioskPose(id),dx=p.x-k.x,dz=k.progress-p.progress,c=Math.cos(k.yaw),s=Math.sin(k.yaw);return {u:c*dx-s*dz,v:s*dx+c*dz}; }
export function insideKiosk(id:number,p:WalkPoint):boolean { const {u,v}=kioskLocal(id,p);return Math.abs(u)<5&&Math.abs(v)<13; }
export function kioskRoof(id:number):FacilityBox {return {...kioskPose(id),id:`${id}:shop-roof`,y:4.27,width:10.4,height:.24,length:26.4,color:0x43535a,solid:true};}
/** Actual walls, an open entrance and shelves. Shared with walking and vehicle collision. */
export function kioskBoxes(id:number):FacilityBox[] {
  const boxes:FacilityBox[]=[];
  const box=(name:string,u:number,v:number,y:number,width:number,height:number,length:number,color:number,solid=true)=>boxes.push({...kioskPoint(id,u,v),yaw:kioskPose(id).yaw,id:`${id}:shop-${name}`,y,width,height,length,color,solid});
  box('back',4.85,0,2.1,.3,4.2,26,0xc8c3b6);
  for(const sign of [-1,1]) {box(`end-${sign}`,0,sign*12.85,2.1,10,4.2,.3,0xc8c3b6);box(`front-${sign}`,-4.85,sign*7.2,2.1,.3,4.2,11.6,0xc8c3b6);}
  box('lintel',-4.85,0,3.35,.3,1.7,2.8,0xc8c3b6);
  // Two bollards prevent vehicles driving through the pedestrian entrance.
  for(const side of [-1,1])box(`bollard-${side}`,-4.15,side*.9,.45,.18,.9,.18,0xe3bc59);
  for(const side of [-1,1])box(`window-${side}`,-5.02,side*6,2.0,.05,1.7,6,0x426477,false);
  boxes.push(kioskRoof(id));
  box('floor',0,0,.06,9.7,.1,25.7,0xd0c9b7,false);
  box('counter',2,10,.55,3,1.1,1.2,0x536c70);
  for (const [i,p] of PRODUCTS.entries()) {
    box(`shelf-${i}`,p.u,p.v,.65,.85,1.3,2.1,0x7c8486);
    for(let j=0;j<3;j++) box(`product-${i}-${j}`,p.u,p.v+(j-1)*.55,1.48,.38,.35,.35,p.color,false);
  }
  return boxes;
}
export function nearbyProduct(id:number,pose:WalkPose):Product|undefined {
  let best:Product|undefined,score=2.5;
  for(const product of PRODUCTS) { const p=kioskPoint(id,product.u,product.v),dx=p.x-pose.x,dp=p.progress-pose.progress,d=Math.hypot(dx,dp);
    if(d<score&&d>.01&&(-Math.sin(pose.yaw)*dx+Math.cos(pose.yaw)*dp)/d>.45) {best=product;score=d;}}
  return best;
}
