import { cityStationPair, cityTrainPose, CITY_STATION_PLATFORM_HEIGHT, CITY_TRAIN_LENGTH, CITY_TRAIN_SERVICES, stationPlatformBands, type CityStation, type CityTrainPose } from './city-station.ts';
import { stationWalkAt, type StationWalkPose, type StationWalkWorld } from './station-walking.ts';

/** Door centers in world X relative to the center of the symmetric five-coach train. */
export const TRAIN_DOOR_OFFSETS=Array.from({length:5},(_,i)=>[-6,6].map(d=>(i-2)*15.8+d)).flat();
export function trainDoorWorldX(train:CityTrainPose,offset:number){return train.x+offset*train.length/CITY_TRAIN_LENGTH;}
export interface TrainRide { cityId:number; track:number; doorOffset:number; platformSide:-1|1 }
export interface BoardingPoint { ride:TrainRide; pose:StationWalkPose; train:CityTrainPose }
export function rideTrain(ride:TrainRide,time:number):CityTrainPose {
  return cityTrainPose(ride.cityId,time,CITY_TRAIN_SERVICES[ride.track-1].seed);
}
/** Each track has one adjacent designated platform; no access from the track bed. */
export function trainPlatformSide(station:CityStation,train:CityTrainPose):-1|1 {
  const b=stationPlatformBands(station).find(b=>b.tracks.includes(train.track))!;
  return (b.from+b.to)/2>train.progress?1:-1;
}
export function boardingPose(train:CityTrainPose,offset:number,side:-1|1):StationWalkPose {
  return {x:trainDoorWorldX(train,offset),progress:train.progress+side*2.7,y:CITY_STATION_PLATFORM_HEIGHT,yaw:side===1?Math.PI:0,pitch:0};
}
export function nearbyTrainDoor(world:StationWalkWorld,p:StationWalkPose,time:number):BoardingPoint|undefined {
  if(Math.abs(p.y-CITY_STATION_PLATFORM_HEIGHT)>.1)return;
  const station=world.station, candidates:BoardingPoint[]=[];
  for(const service of CITY_TRAIN_SERVICES){
    const train=cityTrainPose(station.cityId,time,service.seed);
    if(train.stoppedAt!==station.side||train.doors<.95)continue;
    const platformSide=trainPlatformSide(station,train);
    for(const doorOffset of TRAIN_DOOR_OFFSETS){
      const pose=boardingPose(train,doorOffset,platformSide);
      if(Math.hypot(pose.x-p.x,pose.progress-p.progress)>2.1||!stationWalkAt(world,pose))continue;
      // The player must be on the actual boarding platform, not the opposite track.
      if((p.progress-train.progress)*platformSide<2.1||Math.abs(p.progress-pose.progress)>1.35)continue;
      candidates.push({train,pose,ride:{cityId:station.cityId,track:train.track,doorOffset,platformSide}});
    }
  }
  return candidates.sort((a,b)=>Math.hypot(a.pose.x-p.x,a.pose.progress-p.progress)-Math.hypot(b.pose.x-p.x,b.pose.progress-p.progress))[0];
}
/** Seated viewpoint, inside a coach next to a window. Looking is independent of movement. */
export function trainRidePose(ride:TrainRide,time:number,view:Pick<StationWalkPose,'yaw'|'pitch'>):StationWalkPose {
  const train=rideTrain(ride,time);
  const coach=Math.round(ride.doorOffset/15.8);
  return {...view,x:trainDoorWorldX(train,coach*15.8+1.2),progress:train.progress+ride.platformSide*.28,y:CITY_STATION_PLATFORM_HEIGHT+.18};
}
export function trainRideStation(ride:TrainRide,time:number):CityStation|undefined {
  const train=rideTrain(ride,time),pair=cityStationPair(ride.cityId);
  return train.stoppedAt===-1?pair.west:train.stoppedAt===1?pair.east:undefined;
}
export function trainExitPose(world:StationWalkWorld,ride:TrainRide,time:number):StationWalkPose|undefined {
  const train=rideTrain(ride,time);
  if(world.station.cityId!==ride.cityId||train.stoppedAt!==world.station.side||train.doors<.95)return;
  // Try the original door first and then neighboring doors if a ramp affects clearance.
  for(const offset of [...TRAIN_DOOR_OFFSETS].sort((a,b)=>Math.abs(a-ride.doorOffset)-Math.abs(b-ride.doorOffset))){
    const p=boardingPose(train,offset,trainPlatformSide(world.station,train));
    const hit=stationWalkAt(world,p);if(hit)return hit;
  }
}
