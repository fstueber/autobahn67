import { kioskPoint, type WalkPoint } from '../core/kiosk.ts';
import { distance, exitPoint, walkRoute, walkSegment, type Obstacle } from '../core/walking.ts';
export interface Pedestrian extends WalkPoint { y?:number; id:string; yaw:number; moving:boolean; luggage?:boolean; bag?:boolean; purpose?:string; stride:number; color:number; seated?:boolean; attached?:boolean; sheltered?:boolean; boarding?:boolean; seatHeight?:number; pitch?:number; roll?:number; talking?:boolean; listening?:boolean; conversationYaw?:number; conversationId?:string }
export interface ShopVisit { person:Pedestrian; home:WalkPoint; shop:WalkPoint; path:WalkPoint[]; index:number; phase:'to-shop'|'shopping'|'return'|'done'; wait:number; retry:number }
export function startShopVisit(id:number,car:Obstacle,obstacles:readonly Obstacle[],serial:string,slot:number):ShopVisit|undefined {
  const home=exitPoint(id,car,obstacles),shop=kioskPoint(id,0,slot%2===0?-2:2);
  if(!home)return;const path=walkRoute(id,home,shop,obstacles);if(!path)return;
  return {person:{...home,id:serial,yaw:0,moving:false,stride:0,color:slot%2===0?0x326a91:0xb17442},home,shop,path,index:1,phase:'to-shop',wait:10+slot%3*4,retry:0};
}
export function stepShopVisit(id:number,visit:ShopVisit,dt:number,obstacles:readonly Obstacle[]):void {
  if(visit.phase==='done')return;
  const p=visit.person;p.moving=false;
  if(visit.phase==='shopping'){visit.wait-=dt;if(visit.wait>0)return;visit.phase='return';visit.path=visit.path.slice().reverse();visit.index=1;}
  const target=visit.path[visit.index];
  if(!target){if(visit.phase==='return')visit.phase='done';else visit.phase='shopping';return;}
  const d=distance(p,target),fraction=d<1e-6?1:Math.min(1,1.55*dt/d);
  const next={x:p.x+(target.x-p.x)*fraction,progress:p.progress+(target.progress-p.progress)*fraction};
  if(!walkSegment(id,p,next,obstacles)){visit.retry+=dt;if(visit.retry>=2){visit.retry=0;const route=walkRoute(id,p,visit.phase==='return'?visit.home:visit.shop,obstacles);if(route){visit.path=route;visit.index=1;}}return;}
  visit.retry=0;if(d>1e-6){p.yaw=-Math.atan2(next.x-p.x,next.progress-p.progress);p.moving=true;p.stride+=distance(p,next);}
  Object.assign(p,next);if(fraction===1)visit.index++;
}
