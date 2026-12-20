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
        moving:!waiting,stride:time*.95+i,color:COLORS[(i+index)%COLORS.length]};
    });
  });
}
export function stationPassengersNear(progress:number,time:number):Pedestrian[]{
  return cityStationsNear(progress-80,progress+80).flatMap(s=>stationPassengers(s,time)).slice(0,MAX_STATION_PASSENGERS);
}

import { cityTrainPose, CITY_TRAIN_SERVICES, CITY_TRAIN_DWELL } from '../core/city-station.ts';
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
        moving:true,stride:time*1.25,color:COLORS[(i+service.track)%COLORS.length]}];
    });
  });
}
export function stationExchangePeopleNear(progress:number,time:number):Pedestrian[]{
  return cityStationsNear(progress-80,progress+80).flatMap(s=>stationExchangePeople(s,time)).slice(0,MAX_RAIL_EXCHANGE_PEOPLE);
}
