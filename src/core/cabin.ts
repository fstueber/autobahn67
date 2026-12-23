import type {StationWalkPose} from './station-walking.ts';
export interface Cabin {along:number;across:number;seated:boolean}
export interface CabinPose {x:number;progress:number;yaw:number;floor:number}
export function newCabin():Cabin{return {along:0,across:0,seated:false};}
export function cabinView(c:Cabin,p:CabinPose,view:Pick<StationWalkPose,'yaw'|'pitch'>):StationWalkPose{
 const side=c.seated?.66:c.across;
 return {...view,x:p.x+Math.cos(p.yaw)*side-Math.sin(p.yaw)*c.along,progress:p.progress+Math.sin(p.yaw)*side+Math.cos(p.yaw)*c.along,y:p.floor-(c.seated?.48:0)};
}
export function moveCabin(c:Cabin,p:CabinPose,view:Pick<StationWalkPose,'yaw'|'pitch'>,length:number,width:number,forward:number,side:number,dt:number):StationWalkPose{
 if(!c.seated){const angle=view.yaw-p.yaw,k=1.6*Math.max(0,Math.min(dt,.1))/Math.max(1,Math.hypot(forward,side));
  c.along=Math.max(-length/2+1,Math.min(length/2-1,c.along+(Math.cos(angle)*forward+Math.sin(angle)*side)*k));
  c.across=Math.max(-width/2,Math.min(width/2,c.across+(-Math.sin(angle)*forward+Math.cos(angle)*side)*k));}
 return cabinView(c,p,view);
}
