import { roadOffset } from './driving.ts';
import { roadX } from './guardrails.ts';
import { isForecourt, stationAt, stationProgress, stationDistance, stationLocalOffset, stationWorldOffset } from './road-network.ts';
import type { OperationTelemetry } from './operation.ts';
import type { FacilityBox } from './service-area.ts';
import type { WalkPoint, WalkPose } from './kiosk.ts';
export interface Obstacle extends WalkPoint { yaw:number; width:number; length:number }
export const WALK_SPEED=1.65;
export function canExitCar(p:WalkPoint,speedMps:number,upright:number,op:OperationTelemetry):boolean {
  return isForecourt(p.progress,roadOffset(p.x,p.progress))&&Number.isFinite(speedMps)&&Math.abs(speedMps)<.5/3.6&&upright>.85&&(op.selector==='P'||op.parkingBrake)&&!op.running;
}
export function walkObstacles(boxes:readonly FacilityBox[]):Obstacle[] {return boxes.filter(b=>b.solid&&b.y-b.height/2<1.85).map(b=>b);}
export function walkClear(id:number,p:WalkPoint,obstacles:readonly Obstacle[],radius=.32):boolean {
  if(!Number.isFinite(p.x)||!Number.isFinite(p.progress))return false;
  if(stationAt(p.progress,roadOffset(p.x,p.progress))!==id||!isForecourt(p.progress,roadOffset(p.x,p.progress)-radius)||!isForecourt(p.progress,roadOffset(p.x,p.progress)+radius))return false;
  return !obstacles.some(b=>{const dx=p.x-b.x,dz=b.progress-p.progress,c=Math.cos(b.yaw),s=Math.sin(b.yaw);return Math.abs(c*dx-s*dz)<b.width/2+radius&&Math.abs(s*dx+c*dz)<b.length/2+radius;});
}
export function distance(a:WalkPoint,b:WalkPoint):number {return Math.hypot(a.x-b.x,a.progress-b.progress);}
export function walkSegment(id:number,a:WalkPoint,b:WalkPoint,obstacles:readonly Obstacle[]):boolean {
  const steps=Math.max(1,Math.ceil(distance(a,b)/.22));for(let i=1;i<=steps;i++){const t=i/steps;if(!walkClear(id,{x:a.x+(b.x-a.x)*t,progress:a.progress+(b.progress-a.progress)*t},obstacles))return false;}return true;
}
export function moveWalk(id:number,pose:WalkPose,forward:number,side:number,dt:number,obstacles:readonly Obstacle[]):WalkPose {
  const scale=WALK_SPEED*Math.max(0,Math.min(.1,dt))/Math.max(1,Math.hypot(forward,side));
  const dx=(-Math.sin(pose.yaw)*forward+Math.cos(pose.yaw)*side)*scale,dp=(Math.cos(pose.yaw)*forward+Math.sin(pose.yaw)*side)*scale;
  let next={...pose,x:pose.x+dx};if(!walkClear(id,next,obstacles))next={...pose};const p={...next,progress:next.progress+dp};return walkClear(id,p,obstacles)?p:next;
}
export function exitPoint(id:number,car:Obstacle,obstacles:readonly Obstacle[]):WalkPoint|undefined {
  if(!isForecourt(car.progress,roadOffset(car.x,car.progress)))return;
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
  for(const [u,v] of [[-car.width/2-.5,0],[car.width/2+.5,0],[0,car.length/2+.55],[0,-car.length/2-.55]]){
    const p={x:car.x+c*u+s*v,progress:car.progress+s*u-c*v};if(walkClear(id,p,obstacles))return p;
  }
}
/** Bounded A* on a 1 m station-local grid, with checked diagonal segments and exact endpoints. */
export function walkRoute(id:number,start:WalkPoint,end:WalkPoint,obstacles:readonly Obstacle[]):WalkPoint[]|undefined {
  if(!walkClear(id,start,obstacles)||!walkClear(id,end,obstacles))return;
  if(walkSegment(id,start,end,obstacles))return [start,end];
  const W=43,H=242;
  const point=(k:number):WalkPoint=>{const p=stationProgress(id,16+Math.floor(k/W));return {progress:p,x:roadX(p,stationWorldOffset(id,32+k%W))};};
  const nearest=(p:WalkPoint)=>{const row=Math.round(stationDistance(id,p.progress)-16),col=Math.round(stationLocalOffset(id,roadOffset(p.x,p.progress))-32);let best=-1,d=Infinity;for(let r=row-2;r<=row+2;r++)for(let c=col-2;c<=col+2;c++){if(r<0||r>=H||c<0||c>=W)continue;const k=r*W+c,q=point(k),n=distance(p,q);if(n<d&&walkClear(id,q,obstacles)&&walkSegment(id,p,q,obstacles)){best=k;d=n;}}return best;};
  const first=nearest(start),last=nearest(end);if(first<0||last<0)return;
  const open=[first],cost=new Map([[first,0]]),parent=new Map<number,number>(),closed=new Set<number>();
  while(open.length){let at=0,best=Infinity;for(let i=0;i<open.length;i++){const f=cost.get(open[i])!+distance(point(open[i]),end);if(f<best){at=i;best=f;}}const k=open.splice(at,1)[0];if(k===last){const path=[end];let n=k;while(n!==first){path.push(point(n));n=parent.get(n)!;}path.push(point(first),start);return path.reverse();}closed.add(k);const p=point(k),r=Math.floor(k/W),c=k%W;
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc||r+dr<0||r+dr>=H||c+dc<0||c+dc>=W)continue;const n=(r+dr)*W+c+dc;if(closed.has(n))continue;const q=point(n),g=cost.get(k)!+distance(p,q);if(g>=(cost.get(n)??Infinity)||!walkSegment(id,p,q,obstacles))continue;cost.set(n,g);parent.set(n,k);if(!open.includes(n))open.push(n);}
  }
}
