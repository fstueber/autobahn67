import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityStationPair, stationPlatformBands, stationTransferRamps, stationTransferBridge } from '../src/core/city-station.ts';
import { cityTrainPose, CITY_TRAIN_SERVICES, stationTrainArrivals, CITY_STATION_PLATFORM_HEIGHT, STATION_BRIDGE_HEIGHT } from '../src/core/city-station.ts';
import { stationWalkWorld, stationWalkAt, moveStationWalk, stationWalkLabel, type StationWalkPose, type StationWalkWorld } from '../src/core/station-walking.ts';
import { nearbyTrainDoor, boardingPose, trainPlatformSide, trainDoorWorldX, trainRidePose, trainRideStation, trainExitPose, TRAIN_DOOR_OFFSETS } from '../src/core/train-ride.ts';
import { stationExchangePeople } from '../src/traffic/station-passengers.ts';

function walkTo(world:StationWalkWorld,start:StationWalkPose,x:number,progress:number){
  let p=start;
  for(let i=0;i<1800;i++){
    const dx=x-p.x,dp=progress-p.progress;
    if(Math.hypot(dx,dp)<.12)return p;
    p=moveStationWalk(world,{...p,yaw:-Math.atan2(dx,dp)},1,0,.1);
  }
  assert.fail(`Blocked walking to ${x},${progress}: ${JSON.stringify(p)}`);
}
test('both transfer bridges allow continuous walking to every island platform and back',()=>{
  const pair=cityStationPair(0);
  for(const s of [pair.west,pair.east]){
    const world=stationWalkWorld(s),ramps=stationTransferRamps(s),bands=stationPlatformBands(s),bridge=stationTransferBridge(s);
    const x=(bridge.left+bridge.right)/2,mainP=(ramps[0].from+ramps[0].to)/2;
    let pose:StationWalkPose={x:s.left+34,progress:mainP,y:8,yaw:0,pitch:0};
    assert.ok(stationWalkAt(world,pose));
    pose=walkTo(world,pose,x,mainP);assert.ok(Math.abs(pose.y-STATION_BRIDGE_HEIGHT)<.05);
    for(const [i,r] of ramps.entries()){
      const p=(r.from+r.to)/2;
      pose=walkTo(world,pose,x,p);
      pose=walkTo(world,pose,s.left+34,p);
      assert.ok(Math.abs(pose.y-CITY_STATION_PLATFORM_HEIGHT)<.05);
      assert.equal(stationWalkLabel(pose,s),'Gleis '+bands[i].tracks.join(' / '));
      pose=walkTo(world,pose,x,p);
      assert.ok(Math.abs(pose.y-STATION_BRIDGE_HEIGHT)<.05);
    }
    pose=walkTo(world,pose,x,mainP);pose=walkTo(world,pose,s.left+34,mainP);assert.equal(pose.y,8);
  }
});
test('all six services have synchronized doors, departures and a ride between both cities',()=>{
  for(const id of [-2,0,3])for(const s of Object.values(cityStationPair(id)))for(const service of CITY_TRAIN_SERVICES){
    const t=Array.from({length:120},(_,i)=>i).find(i=>{const train=cityTrainPose(id,i,service.seed);return train.stoppedAt===s.side&&train.doors===1;})!;
    const train=cityTrainPose(id,t,service.seed),world=stationWalkWorld(s);
    const player=boardingPose(train,TRAIN_DOOR_OFFSETS[6],trainPlatformSide(s,train));
    const boarding=nearbyTrainDoor(world,player,t);
    assert.ok(boarding);assert.equal(boarding.ride.track,service.track);
    assert.equal(nearbyTrainDoor(world,{...player,y:0},t),undefined);
    assert.equal(nearbyTrainDoor(world,{...player,progress:train.progress},t),undefined);
    const ride=boarding.ride;
    const seated=trainRidePose(ride,t,{yaw:0,pitch:.1}),moving=trainRidePose(ride,t+30,seated);
    assert.ok(Math.abs(moving.x-seated.x)>100);assert.equal(moving.y,seated.y);assert.equal(moving.pitch,.1);
    assert.equal(trainRideStation(ride,t+30),undefined);assert.equal(trainExitPose(world,ride,t+30),undefined);
    const destination=trainRideStation(ride,t+60);assert.equal(destination?.side,-s.side);
    const arrival=cityTrainPose(id,t+60,service.seed);
    assert.equal(arrival.doors,1);
    assert.ok(trainExitPose(stationWalkWorld(destination!),ride,t+60));
    const schedule=stationTrainArrivals(s,t).find(a=>a.track===service.track)!;
    assert.equal(schedule.doors,train.doors);assert.ok(schedule.departure>0&&schedule.departure<18);
  }
});
test('exchange pedestrians appear only on fully open trains and cross the correct doorway',()=>{
  const s=cityStationPair(0).west;let count=0;
  for(let t=0;t<120;t+=.25)for(const p of stationExchangePeople(s,t)){
    const train=CITY_TRAIN_SERVICES.map(service=>cityTrainPose(0,t,service.seed)).find(train=>p.id.startsWith('rail-exchange:'+train.id+':'))!;
    assert.equal(train.stoppedAt,s.side);assert.ok(train.doors>=.95);
    assert.ok(TRAIN_DOOR_OFFSETS.some(offset=>Math.abs(p.x-trainDoorWorldX(train,offset))<.001));
    assert.ok((p.progress-train.progress)*trainPlatformSide(s,train)>=1.1-.001);
    count++;
  }
  assert.ok(count>0);
});

test('paired escalators carry stationary pedestrians uphill and downhill',()=>{
  const s=cityStationPair(0).east,w=stationWalkWorld(s),r=stationTransferRamps(s)[1];
  for(const direction of [-1,1]){
    const p=(r.from+r.to)/2+direction*.4;
    const x=(r.left+r.right)/2,y=(r.h0+r.h1)/2;
    const before={x,progress:p,y,yaw:0,pitch:0};
    const after=moveStationWalk(w,before,0,0,.1);
    assert.ok((after.x-before.x)*direction>.01);
    assert.ok((after.y-before.y)*direction<0);
  }
});
