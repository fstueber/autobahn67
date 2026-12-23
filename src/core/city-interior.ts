import type {RuralBox} from './rural-road.ts';
import type {StationSurface} from './city-station.ts';
import type {StationWalkPose} from './station-walking.ts';
// Storeys share the same elevation for rendering, collisions and pedestrian access.
export const HOTEL_STOREY=4.4;
export const HOTEL_LEVELS=3;
export const hotelStairRect=(x:number,p:number)=>({left:x-4,right:x,from:p-18,to:p-4});
export const hotelLiftPoint=(x:number,p:number)=>({x:x+7,progress:p-15});
export interface HotelPart {name:string;x:number;progress:number;y:number;width:number;height:number;length:number;color:number;solid:boolean}
export function hotelParts(x:number,p:number):HotelPart[]{
 const parts:HotelPart[]=[];const add=(name:string,px:number,pp:number,y:number,width:number,height:number,length:number,color:number,solid=true)=>parts.push({name,x:px,progress:pp,y,width,height,length,color,solid});
 const stair=hotelStairRect(x,p),lift=hotelLiftPoint(x,p);
 for(let k=1;k<HOTEL_LEVELS;k++){
  const h=k*HOTEL_STOREY,center=h+HOTEL_STOREY/2;
  // Four disjoint slab rectangles leave a real opening for the stairs.
  const l=x-38,r=x+38,f=p-29,t=p+29;
  for(const [i,[a,b,c,d]] of [[l,stair.left,f,t],[stair.right,r,f,t],[stair.left,stair.right,f,stair.from],[stair.left,stair.right,stair.to,t]].entries())add(`level-${k}-slab-${i}`,(a+b)/2,(c+d)/2,h-.12,b-a,.24,d-c,0xc3bfb5);
  for(const [i,xx] of [l+.18,r-.18].entries())add(`level-${k}-wall-x-${i}`,xx,p,center,.36,HOTEL_STOREY,58,0xb6b8b2);
  for(const [i,pp] of [f+.18,t-.18].entries())add(`level-${k}-wall-p-${i}`,x,pp,center,76,HOTEL_STOREY,.36,0xb6b8b2);
  // Blue tinted window bands on the facade, separated from interior walls.
  for(const side of [-1,1])for(let i=-5;i<=5;i++)add(`level-${k}-window-${side}-${i}`,x+i*6,p+side*29.015,center+.25,4.55,2.1,.035,0x53768c,false);
  // Furnished lounge, with unobstructed central access to stairs and lift.
  for(const side of [-1,1]){add(`level-${k}-sofa-${side}`,x+side*19,p+9,h+.45,4,.9,1.3,0x617c87);add(`level-${k}-table-${side}`,x+side*19,p+6,h+.39,2,.77,1.1,0x9c8066);}
  for(const [i,xx] of [stair.left-.05,stair.right+.05].entries())add(`level-${k}-stair-rail-${i}`,xx,(stair.from+stair.to)/2,h+.48,.10,.95,stair.to-stair.from,0x6a7c87);
  if(k===HOTEL_LEVELS-1)add(`level-${k}-stair-end`,(stair.left+stair.right)/2,stair.from-.05,h+.48,4.1,.95,.1,0x6a7c87);
 }
 for(let k=0;k<HOTEL_LEVELS-1;k++)for(let j=0;j<28;j++){
  const depth=(stair.to-stair.from)/28,step=(j+1)*HOTEL_STOREY/28,y=k*HOTEL_STOREY+step/2;
  add(`stair-${k}-${j}`,(stair.left+stair.right)/2,stair.from+(j+.5)*depth,y,3.8,step,depth+.005,0xa9a59b,false);
 }
 for(let k=0;k<HOTEL_LEVELS;k++){
  add(`lift-marker-${k}`,lift.x,lift.progress,k*HOTEL_STOREY+.035,1.65,.07,1.65,0x3e799b,false);
  add(`lift-sign-${k}`,lift.x,lift.progress+1.6,k*HOTEL_STOREY+1.35,1.5,2.7,.15,0x607a88);
 }
 return parts;
}
function hotelRoots(boxes:readonly RuralBox[]){return boxes.filter(b=>b.id.includes(':hotel:')&&b.id.endsWith(':floor'));}
export function hotelWalkSurfaces(boxes:readonly RuralBox[]):StationSurface[]{
 const out:StationSurface[]=[];
 for(const b of hotelRoots(boxes)){
  const stair=hotelStairRect(b.x,b.progress),l=b.x-37.7,r=b.x+37.7,f=b.progress-28.7,t=b.progress+28.7;
  for(let k=1;k<HOTEL_LEVELS;k++){
   const h=k*HOTEL_STOREY;
   for(const [left,right,from,to] of [[l,stair.left,f,t],[stair.right,r,f,t],[stair.left,stair.right,f,stair.from],[stair.left,stair.right,stair.to,t]])out.push({left,right,from,to,h0:h,h1:h,axis:'progress',level:k,kind:'deck'});
  }
  for(let k=0;k<HOTEL_LEVELS-1;k++)out.push({...stair,h0:k*HOTEL_STOREY,h1:(k+1)*HOTEL_STOREY,axis:'progress',level:k,kind:'foot'});
 }
 return out;
}
export function hotelLift(boxes:readonly RuralBox[],p:StationWalkPose):{destination:StationWalkPose;level:number}|undefined{
 for(const b of hotelRoots(boxes)){
  const l=hotelLiftPoint(b.x,b.progress);if(Math.hypot(p.x-l.x,p.progress-l.progress)>1.5)continue;
  const current=Math.round(p.y/HOTEL_STOREY);if(current<0||current>=HOTEL_LEVELS||Math.abs(p.y-current*HOTEL_STOREY)>.15)continue;
  const level=(current+1)%HOTEL_LEVELS;return {destination:{...p,...l,y:level*HOTEL_STOREY},level};
 }
}
