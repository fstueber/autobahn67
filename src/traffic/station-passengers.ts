import { cityStationsNear, stationPlatformBands, stationTrainPhase, CITY_STATION_PLATFORM_HEIGHT, type CityStation } from '../core/city-station.ts';
import type { Pedestrian } from './pedestrians.ts';

export const PASSENGERS_PER_PLATFORM=8;
export const MAX_STATION_PASSENGERS=64;
const COLORS=[0x3b6584,0xa85e42,0x54795d,0x745a89,0xb19850,0x525965];
/** Deterministic ambient passengers: each occupies a separate walking segment,
 * waits near the platform edge when a service is imminent, and otherwise strolls.
 * They never enter track beds, and remain independent of bus passenger queues. */
export function stationPassengers(s:CityStation,time:number):Pedestrian[]{
  return stationPlatformBands(s).flatMap((band,index)=>{
    const width=(s.right-s.left-32)/PASSENGERS_PER_PLATFORM;
    return Array.from({length:PASSENGERS_PER_PLATFORM},(_,i)=>{
      const track=band.tracks[i%band.tracks.length];
      const arrival=stationTrainPhase(s,time,track);
      // Ease into a waiting pose before arrival and away after departure.
      const raw=i%3===0?1:Math.min(1,Math.max(0,(arrival.untilArrival-9)/6),arrival.sinceDeparture/6);
      const activity=raw*raw*(3-2*raw),waiting=activity<.001;
      const phase=time*.34+i*1.7+index*2.1+s.side*.8;
      const center=s.left+26+width*(i+.5), amplitude=Math.min(3,width*.31);
      // Fixed platform-side paths keep the figures away from rails, columns and benches.
      const lowSide=band.tracks.length===1||track===band.tracks[0];
      const progress=lowSide?band.from+.65:band.to-.65;
      const x=center+activity*amplitude*Math.sin(phase);
      return {id:`rail-person:${s.cityId}:${s.side}:${index}:${i}`,x,progress,y:CITY_STATION_PLATFORM_HEIGHT,
        yaw:waiting?(lowSide?Math.PI:0):Math.cos(phase)>=0?-Math.PI/2:Math.PI/2,
        moving:!waiting,luggage:i%3===0,stride:time*.95+i,color:COLORS[(i+index)%COLORS.length]};
    });
  });
}
export function stationPassengersNear(progress:number,time:number):Pedestrian[]{
  return cityStationsNear(progress-80,progress+80).flatMap(s=>stationPassengers(s,time)).slice(0,MAX_STATION_PASSENGERS);
}

import { cityTrainPose, CITY_TRAIN_SERVICES, CITY_TRAIN_DWELL, stationTransferRamps, stationTransferBridge } from '../core/city-station.ts';
import { trainPlatformSide, trainDoorWorldX, TRAIN_DOOR_OFFSETS } from '../core/train-ride.ts';
export const MAX_RAIL_EXCHANGE_PEOPLE=24;
/** Independent passengers cross the doorway only during the fully open period.
 * Boarding and alighting are staggered so the door remains visibly clear. */
export function stationExchangePeople(s:CityStation,time:number):Pedestrian[]{
  return CITY_TRAIN_SERVICES.flatMap(service=>{
    const train=cityTrainPose(s.cityId,time,service.seed),phase=stationTrainPhase(s,time,service.track);
    if(train.stoppedAt!==s.side||train.doors<.95)return [];
    const elapsed=CITY_TRAIN_DWELL-phase.untilDeparture,side=trainPlatformSide(s,train);
    return [3,4,6,8].flatMap((door,i)=>{
      const alighting=elapsed<7, start=(alighting?2:8)+i*.75, u=(elapsed-start)/3;
      if(u<0||u>1)return [];
      const f=alighting?u:1-u;
      return [{id:`rail-exchange:${train.id}:${s.side}:${door}:${alighting?'out':'in'}`,
        x:trainDoorWorldX(train,TRAIN_DOOR_OFFSETS[door]),progress:train.progress+side*(1.1+f*2.15),
        y:CITY_STATION_PLATFORM_HEIGHT+.18*(1-f),yaw:(alighting?side===1:side===-1)?0:Math.PI,
        moving:true,boarding:true,sheltered:true,luggage:i%2===0,stride:time*1.25,color:COLORS[(i+service.track)%COLORS.length]}];
    });
  });
}
export function stationExchangePeopleNear(progress:number,time:number):Pedestrian[]{
  return cityStationsNear(progress-80,progress+80).flatMap(s=>stationExchangePeople(s,time)).slice(0,MAX_RAIL_EXCHANGE_PEOPLE);
}

// Transfer passengers use the same escalator and bridge coordinates as walking players.
export function stationTransferPeople(s:CityStation,time:number):Pedestrian[]{
  const ramps=stationTransferRamps(s),bridge=stationTransferBridge(s);
  return ramps.slice(1).map((r,i)=>{
    const main=ramps[0],x=(bridge.left+bridge.right)/2,a=(r.from+r.to)/2,b=(main.from+main.to)/2;
    const points=[{x:r.right+2,progress:a,y:8},{x:r.right,progress:a,y:8},{x:r.left,progress:a,y:r.h0},{x,progress:a,y:r.h0},{x,progress:b,y:r.h0},{x:main.left,progress:b,y:r.h0},{x:main.right,progress:b,y:8},{x:main.right+2,progress:b,y:8}];
    const lengths=points.slice(1).map((p,j)=>Math.hypot(p.x-points[j].x,p.progress-points[j].progress,p.y-points[j].y)),total=lengths.reduce((a,b)=>a+b,0);
    let distance=(time*1.2+i*11)%(2*total),back=distance>total;if(back)distance=2*total-distance;
    let j=0;while(j<lengths.length-1&&distance>lengths[j])distance-=lengths[j++];
    const p=points[j],q=points[j+1],f=distance/lengths[j];
    return {id:`transfer:${s.cityId}:${s.side}:${i}`,x:p.x+(q.x-p.x)*f,progress:p.progress+(q.progress-p.progress)*f,y:p.y+(q.y-p.y)*f,yaw:-Math.atan2(q.x-p.x,q.progress-p.progress)+(back?Math.PI:0),moving:true,sheltered:true,stride:time,luggage:true,color:COLORS[i]};
  });
}

import {stationShops} from '../core/station-hub.ts';
import {stationWalkAt,stationWalkWorld} from '../core/station-walking.ts';
import {localCommuterPose} from './sidewalk-people.ts';
const hallRoutes=new Map<string,{path:{x:number;progress:number}[];lengths:number[];distance:number;index:number}[]>();
export function stationHallPeople(s:CityStation,time:number,minute=720):Pedestrian[]{
 const key=s.cityId+':'+s.side;
 let paths=hallRoutes.get(key);
 if(!paths){
  paths=[];const world=stationWalkWorld(s),mid=(s.left+s.right)/2;
  for(const [index,shop] of stationShops(s).entries()){
   const d=shop.x<mid?-1:1,goal={x:shop.x,progress:shop.progress+2},
    approach={x:shop.x-d*5.5,progress:goal.progress},start={x:mid+d*7,progress:goal.progress};
   const path=[start,approach,goal],lengths=path.slice(1).map((p,i)=>Math.hypot(p.x-path[i].x,p.progress-path[i].progress));
   // Check every segment against the actual hall/ramp/fixture obstacles.
   if(path.slice(1).every((p,i)=>Array.from({length:Math.max(1,Math.ceil(lengths[i]/.75))+1},(_,j)=>{
     const f=j/Math.max(1,Math.ceil(lengths[i]/.75)),a=path[i];
     return stationWalkAt(world,{x:a.x+(p.x-a.x)*f,progress:a.progress+(p.progress-a.progress)*f,y:0,yaw:0,pitch:0});
    }).every(Boolean)))paths.push({path,lengths,distance:lengths.reduce((a,b)=>a+b,0),index});
  }
  // The main concourses need regular foot traffic as well as shop customers.
  // Reserve short independent, collision-surveyed sections on both outer
  // walkways and the central hall. Separate sections prevent crowd overlap.
  let serial=100;
  for(const x of [s.left+9,mid,s.right-9]){
   const from=s.hallFrom+7,to=s.hallTo-4,span=(to-from)/3;
   for(let j=0;j<3;j++){
    const a={x,progress:from+j*span+.8},b={x,progress:from+(j+1)*span-.8},distance=b.progress-a.progress;
    if(distance<3)continue;
    const legal=Array.from({length:Math.ceil(distance/.65)+1},(_,k)=>{
     const f=k/Math.ceil(distance/.65),at=stationWalkAt(world,{x,progress:a.progress+distance*f,y:0,yaw:0,pitch:0});
     return !!at&&Math.abs(at.y)<.12;
    }).every(Boolean);
    if(legal)paths.push({path:[a,b],lengths:[distance],distance,index:serial++});
   }
  }
  hallRoutes.set(key,paths);if(hallRoutes.size>20)hallRoutes.delete(hallRoutes.keys().next().value!);
 }
 const hour=((minute%1440+1440)%1440)/60;
 return paths.filter((_,i)=>hour>=6&&hour<23||i%3===0).map(r=>{
  const p=localCommuterPose(r.path,r.lengths,r.distance,time,1.05,s.cityId*19+r.index*29);
  return {...p,y:0,id:`hall-shop:${key}:${r.index}`,color:COLORS[r.index%COLORS.length],luggage:r.index%3===0,bag:r.index%2===0,purpose:r.index>=100?'transit':'shopping',sheltered:true};
 });
}
