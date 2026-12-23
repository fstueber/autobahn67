import { cityTransitPose, type CityTransitRun } from '../traffic/city-transit.ts';
import { stationWalkAt, type StationWalkWorld, type StationWalkPose } from './station-walking.ts';

export function busBoarding(world:StationWalkWorld,p:StationWalkPose,runs:readonly CityTransitRun[]):CityTransitRun|undefined {
  if(Math.abs(p.y)>.2)return;
  return runs.find(r=>r.service.cityId===world.station.cityId&&r.service.side===world.station.side&&r.service.doors&&r.service.doorPosition>.95&&r.vehicle.speed<.3&&Math.hypot(p.x-r.service.next.curbX,p.progress-r.service.next.progress)<3.5);
}
export function busRidePose(run:CityTransitRun,view:Pick<StationWalkPose,'yaw'|'pitch'>):StationWalkPose {
  const p=cityTransitPose(run);
  return {...view,x:p.x+Math.cos(p.yaw)*.35+Math.sin(p.yaw)*2,progress:p.progress+Math.sin(p.yaw)*.35-Math.cos(p.yaw)*2,y:.6};
}
export function busExit(world:StationWalkWorld,run:CityTransitRun,view:StationWalkPose):StationWalkPose|undefined {
  if(!run.service.doors||run.service.doorPosition<.95||run.vehicle.speed>.3||run.service.cityId!==world.station.cityId||run.service.side!==world.station.side)return;
  const s=run.service.next;
  return stationWalkAt(world,{...view,x:s.curbX,progress:s.progress,y:0});
}

import {transitPose,type TransitRun} from '../traffic/transit-traffic.ts';
import {newCabin,moveCabin,type Cabin} from './cabin.ts';
export type AnyBusRun=CityTransitRun|TransitRun;
export function isCityRun(r:AnyBusRun):r is CityTransitRun{return 'key' in r;}
export function anyBusPose(r:AnyBusRun){return isCityRun(r)?cityTransitPose(r):transitPose(r.vehicle);}
export function busDoorOpen(r:AnyBusRun){return !('finished' in r&&r.finished)&&r.service.doors&&r.service.doorPosition>.95&&r.vehicle.speed<.3;}
export function openBusNear(p:StationWalkPose,runs:readonly AnyBusRun[]):AnyBusRun|undefined{
 return Math.abs(p.y)<.22?runs.find(r=>busDoorOpen(r)&&Math.hypot(p.x-r.service.next.curbX,p.progress-r.service.next.progress)<3.5):undefined;
}
export function busAlighting(r:AnyBusRun,view:StationWalkPose):StationWalkPose|undefined{
 const s=r.service.next;return busDoorOpen(r)?{...view,x:s.curbX,progress:s.progress,y:0}:undefined;
}
export function walkInsideBus(r:AnyBusRun,c:Cabin,view:StationWalkPose,forward:number,side:number,dt:number):StationWalkPose{
 const p=anyBusPose(r);return moveCabin(c,{...p,floor:p.y-1},view,10.4,.65,forward,side,dt);
}
