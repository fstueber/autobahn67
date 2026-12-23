import {newCabin,moveCabin,type Cabin} from './cabin.ts';
import { city } from './city.ts';
import { urbanRailLines, urbanRailPose, urbanAccess, urbanFloor } from './urban-rail.ts';
import type { RailLine } from './rail-operator.ts';
import { stationWalkAt, type StationWalkWorld,type StationWalkPose } from './station-walking.ts';
export interface UrbanRide {line:RailLine;cabin?:Cabin}
/** Same lift coordinates are used for signs, platforms and player transfers. */
export function urbanLiftNear(world:StationWalkWorld,p:StationWalkPose):{line:RailLine;index:number;up:boolean}|undefined{
 for(const line of urbanRailLines(city(world.station.cityId,world.station.side)))for(let index=0;index<line.stops.length;index++){
  const a=urbanAccess(line,index);
  if(Math.hypot(p.x-a.x,p.progress-a.progress)>2.1)continue;
  if(Math.abs(p.y)<.2)return {line,index,up:true};
  if(Math.abs(p.y-urbanFloor(line))<.2)return {line,index,up:false};
 }
}
export function useUrbanLift(world:StationWalkWorld,p:StationWalkPose):StationWalkPose|undefined{
 const lift=urbanLiftNear(world,p);if(!lift)return;
 const a=urbanAccess(lift.line,lift.index);
 // Land in front of the marked lift panel, not inside its back wall.
 return stationWalkAt(world,{...p,...a,y:lift.up?urbanFloor(lift.line):0},[],.05);
}
export function urbanBoarding(world:StationWalkWorld,p:StationWalkPose,time:number):UrbanRide|undefined{
 for(const line of urbanRailLines(city(world.station.cityId,world.station.side))){
  const train=urbanRailPose(line,time);
  if(train.doors<.95||train.stoppedAt===undefined||Math.abs(p.y-urbanFloor(line))>.12)continue;
  if(Math.abs(p.progress-(line.progress+2.7))>1||Math.abs(p.x-train.x)>line.length/2-2)continue;
  if(!stationWalkAt(world,p))continue;
  return {line,cabin:newCabin()};
 }
}
export function urbanRidePose(ride:UrbanRide,time:number,view:Pick<StationWalkPose,'yaw'|'pitch'>):StationWalkPose{
 const train=urbanRailPose(ride.line,time);
 return {...view,x:train.x+2.5,progress:train.progress+.25,y:urbanFloor(ride.line)+.2};
}
export function urbanExitPose(world:StationWalkWorld,ride:UrbanRide,time:number,view:StationWalkPose):StationWalkPose|undefined{
 const train=urbanRailPose(ride.line,time);
 if(train.stoppedAt===undefined||train.doors<.95||world.station.cityId!==ride.line.cityId||world.station.side!==ride.line.side)return;
 return stationWalkAt(world,{...view,x:train.x+5,progress:train.progress+3,y:urbanFloor(ride.line)});
}

export function walkInsideUrban(ride:UrbanRide,time:number,view:StationWalkPose,forward:number,side:number,dt:number):StationWalkPose{const t=urbanRailPose(ride.line,time);return moveCabin(ride.cabin??=newCabin(),{...t,floor:urbanFloor(ride.line)+.2},view,ride.line.length-1,.6,forward,side,dt);}
