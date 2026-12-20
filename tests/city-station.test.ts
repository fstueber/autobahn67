import { test } from 'node:test';
import assert from 'node:assert/strict';
import { city } from '../src/core/city.ts';
import { cityStation, cityStationGarageAt, cityTrainPose, cityStationPair, cityStationsNear, CITY_STATION_GARAGE_LEVELS, CITY_STATION_PLATFORM_HEIGHT, cityStationGarageLevelFloor, stationTrackProgresses, CITY_TRAIN_LENGTH, CITY_TRAIN_SERVICES, stationPlatformBands } from '../src/core/city-station.ts';
import { roadOffset } from '../src/core/driving.ts';
import { roadSurface } from '../src/core/road-network.ts';
import { speedLimitAt } from '../src/core/regulations.ts';


test('paired stations sit in reserved city blocks and share one multi-track east-west rail line',()=>{
  for(const id of [-2,0,3]){
    const west=cityStation(city(id,-1)),east=cityStation(city(id,1));
    assert.equal(west.trackProgress,east.trackProgress);
    assert.ok(west.right<0 && east.left>0);
    assert.ok(west.right-west.left>74 && east.right-east.left>74);
    assert.deepEqual(stationTrackProgresses(west).length,6);
    assert.ok(stationTrackProgresses(west)[0] < stationTrackProgresses(west)[3]);
    assert.ok(west.hallTo<city(id,-1).progress && east.hallTo<city(id,1).progress);
    const pair=cityStationPair(id);
    assert.deepEqual(pair.west,west); assert.deepEqual(pair.east,east);
  }
});

test('station garages expose five levels, a drivable access ramp and a foot ramp to the hall',()=>{
  const s=cityStation(city(0,1));
  for(let level=1;level<=CITY_STATION_GARAGE_LEVELS;level++){
    const hit=cityStationGarageAt((s.garageFrom+s.garageTo)/2,(s.garageLeft+s.garageRight)/2,cityStationGarageLevelFloor(level)+.75);
    assert.equal(hit?.level,level);
    assert.equal(hit?.ramp,false);
  }
  const access=cityStationGarageAt(s.accessFrom+1,(s.accessLeft+s.accessRight)/2,.65);
  assert.equal(access?.level,1); assert.equal(access?.ramp,true); assert.equal(access?.foot,false);
  const foot=cityStationGarageAt(s.footRampTo-1,(s.footRampLeft+s.footRampRight)/2,-.1);
  assert.equal(foot?.level,1); assert.equal(foot?.ramp,true); assert.equal(foot?.foot,true);
  assert.equal(roadSurface((s.garageFrom+s.garageTo)/2,roadOffset((s.garageLeft+s.garageRight)/2,(s.garageFrom+s.garageTo)/2),cityStationGarageLevelFloor(3)+.75),'garage');
  assert.equal(speedLimitAt((s.garageFrom+s.garageTo)/2,roadOffset((s.garageLeft+s.garageRight)/2,(s.garageFrom+s.garageTo)/2),cityStationGarageLevelFloor(3)+.75),10);
});

test('train timetable uses six tracks, longer trains and through services between both cities',()=>{
  const west=cityStation(city(0,-1)),east=cityStation(city(0,1));
  const [p1,p2,p3,p4]=stationTrackProgresses(west);
  const a=cityTrainPose(0,0,0),b=cityTrainPose(0,20,0),c=cityTrainPose(0,60,0),d=cityTrainPose(0,90,0),e=cityTrainPose(0,8,50);
  assert.equal(a.x,(west.left+west.right)/2);
  assert.equal(a.progress,p1);
  assert.equal(e.progress,p3);
  assert.equal(a.y,CITY_STATION_PLATFORM_HEIGHT+1.3);
  assert.equal(a.length,CITY_TRAIN_LENGTH);
  assert.ok(CITY_TRAIN_LENGTH>70);
  assert.ok(b.x>(west.left+west.right)/2 && b.x<(east.left+east.right)/2);
  assert.equal(c.x,(east.left+east.right)/2);
  assert.ok(d.x<(east.left+east.right)/2 && d.x>(west.left+west.right)/2);
  assert.ok(p1<p2&&p2<p3&&p3<p4);
});

test('station lookup streams nearby stations only once per side',()=>{
  const near=cityStationsNear(city(0,1).progress-120,city(0,1).progress+120);
  const keys=new Set(near.map(s=>`${s.cityId}:${s.side}`));
  assert.equal(near.length,keys.size);
  assert.ok(near.some(s=>s.side===-1));
  assert.ok(near.some(s=>s.side===1));
});

import { stationDriveRamps, stationGarageDecks, stationGarageHoles, stationFootRamp, stationHallRamp, stationLift, stationPlatform, stationSurfaceContains, stationSurfaceHeight, stationSurfaceMesh, cityTrainsNear, cityStationBoxes } from '../src/core/city-station.ts';
import { stationWalkWorld, stationWalkAt, moveStationWalk, useStationLift, stationExitPoint, type StationWalkPose } from '../src/core/station-walking.ts';
import { groundRectangles } from '../src/core/terrain-holes.ts';
import { outsideRecoveryBounds } from '../src/core/road-network.ts';

function walkToward(world:ReturnType<typeof stationWalkWorld>,start:StationWalkPose,x:number,p:number){
  let pose=start;for(let i=0;i<1800;i++){
    const dx=x-pose.x,dp=p-pose.progress;if(Math.hypot(dx,dp)<.12)return pose;
    pose=moveStationWalk(world,{...pose,yaw:-Math.atan2(dx,dp)},1,0,.1);
  }assert.fail(`walk blocked from ${JSON.stringify(start)} toward ${x},${p}: ${JSON.stringify(pose)}`);
}
test('all five garage levels have usable lift landings and a parked-car exit',()=>{
  for(const side of [-1,1] as const){const s=cityStation(city(0,side)),w=stationWalkWorld(s),l=stationLift(s);
    for(let i=1;i<=5;i++){
      const y=cityStationGarageLevelFloor(i),pose={...l,y,yaw:0,pitch:0};assert.ok(stationWalkAt(w,pose));
      const up=useStationLift(w,pose,0);assert.ok(up);assert.equal(up.y,0);
      assert.equal(useStationLift(w,up,i)?.y,y);
      assert.equal(useStationLift(w,{...pose,x:pose.x+5},0),undefined);
      const car={x:(s.garageLeft+s.garageRight)/2,progress:s.garageTo-14,yaw:0,width:1.9,length:4.65,bottom:y,top:y+1.5};
      const door=stationExitPoint(w,car,y);assert.ok(door);assert.equal(door.y,y);
    }
  }
});
test('walk continuously from B1 up the foot ramp into the hall and to the platform',()=>{
  for(const side of [-1,1] as const){const s=cityStation(city(0,side)),w=stationWalkWorld(s),r=stationFootRamp(s),h=stationHallRamp(s),platform=stationPlatform(s),x=(r.left+r.right)/2;
    let p:StationWalkPose={x,progress:r.from,y:r.h0,yaw:0,pitch:0};
    p=walkToward(w,p,x,r.to+.65);assert.ok(Math.abs(p.y)<.04);
    // Walk to the low end of the hall ramp and ascend across the hall.
    p=walkToward(w,p,s.left+9,s.hallTo-3);p=walkToward(w,p,s.left+9,(h.from+h.to)/2);
    p=walkToward(w,p,h.right+1,(h.from+h.to)/2);assert.ok(p.y>CITY_STATION_PLATFORM_HEIGHT-.05);
    p=walkToward(w,p,h.right+1,platform.from+.8);assert.ok(Math.abs(p.y-CITY_STATION_PLATFORM_HEIGHT)<.05);
    assert.ok(stationSurfaceContains(platform,p.x,p.progress));
    // Cannot step from the platform into the track bed or fall to the level below.
    for(let i=0;i<100;i++)p=moveStationWalk(w,{...p,yaw:Math.PI},1,0,.1);
    assert.ok(p.progress>=platform.from-.4);assert.ok(p.y>7.95);
    p=walkToward(w,p,h.right+1,(h.from+h.to)/2);p=walkToward(w,p,h.left,(h.from+h.to)/2);assert.ok(Math.abs(p.y)<.05);
    p=walkToward(w,p,h.left,s.hallTo-3);assert.ok(Math.abs(p.y)<.05);
  }
});
test('garage slopes match the actual meshes, connect their pads and have open wells',()=>{
  for(const side of [-1,1] as const){const s=cityStation(city(0,side)),ramps=stationDriveRamps(s),decks=stationGarageDecks(s);
    for(const [i,r] of ramps.entries()){
      const x=(r.left+r.right)/2,mid=(r.from+r.to)/2,y=stationSurfaceHeight(r,x,mid);
      assert.ok(Math.abs(r.h0-r.h1)/(r.to-r.from)<.15);
      const hit=cityStationGarageAt(mid,x,y+.65);assert.ok(hit?.ramp);
      assert.equal(outsideRecoveryBounds(mid,roadOffset(x,mid)),false);
      if(i===0){assert.ok(stationGarageHoles(r.from,r.to).some(h=>h.left===r.left&&h.from===r.from));assert.ok(!groundRectangles(r.from,r.to,r.left-2,r.right+2,stationGarageHoles(r.from,r.to)).some(h=>x>h.left&&x<h.right&&mid>h.from&&mid<h.to));}
      else for(const [p,h] of [[r.from,r.h0],[r.to,r.h1]])assert.ok(decks.some(d=>stationSurfaceContains(d,x,p)&&Math.abs(d.h0-h)<1e-8));
      const m=stationSurfaceMesh(r,0),shift=stationSurfaceMesh(r,2048);for(let j=0;j<m.vertices.length;j++)assert.ok(Math.abs(shift.vertices[j]-m.vertices[j]-(j%3===2?2048:0))<.002);
      for(const d of decks.filter(d=>stationSurfaceContains(d,x,mid)))assert.ok(Math.abs(d.h0-y)>=3.8-1e-6,'solid floor in ramp well');
    }
  }
});
test('six scheduled trains use separated tracks; the hall has no solid interior block',()=>{
  const s=cityStation(city(0,1));for(let t=0;t<100;t+=.25){const trains=cityTrainsNear(s.trackProgress-20,s.trackProgress+20,t);assert.equal(trains.length,6);assert.equal(new Set(trains.map(train=>train.progress)).size,6);}
  const world=stationWalkWorld(s),p={x:(s.left+s.right)/2,progress:s.hallTo-3,y:0,yaw:0,pitch:0};assert.ok(stationWalkAt(world,p));
  assert.ok(cityStationBoxes(city(0,1)).some(b=>b.id.includes('ticket-counter')));
});

import { stationRailBoxes } from '../src/core/station-rail.ts';
import { stationTrainArrivals } from '../src/core/city-station.ts';
test('rail piers avoid road surfaces and garage recovery areas, arrivals agree with actual trains',()=>{
  for(const id of [-3,0,3]){
    const pair=cityStationPair(id),boxes=stationRailBoxes(id);assert.ok(boxes.length>5);
    for(const b of boxes.filter(b=>b.id.includes(':pier:')))for(const dx of [-b.width/2,b.width/2])for(const dp of [-b.length/2,b.length/2])assert.equal(roadSurface(b.progress+dp,roadOffset(b.x+dx,b.progress+dp)),'grass');
    for(const s of [pair.west,pair.east])for(let t=0;t<100;t+=.5){const arrivals=stationTrainArrivals(s,t);assert.equal(arrivals.length,6);for(const a of arrivals){const seed=CITY_TRAIN_SERVICES.find(service=>service.track===a.track)!.seed;const train=cityTrainPose(id,t,seed);if(a.seconds===0)assert.ok(Math.abs(train.x-(s.left+s.right)/2)<.01);}}
  }
});

import { stationPassengers, stationPassengersNear, MAX_STATION_PASSENGERS, PASSENGERS_PER_PLATFORM } from '../src/traffic/station-passengers.ts';
import { cityBoxes } from '../src/core/city.ts';

test('six services arrive at regular 20-second intervals and remain within their tracks',()=>{
  const pair=cityStationPair(0);
  for(const s of [pair.west,pair.east]){
    const arrivals:number[]=[];
    for(let t=0;t<120;t++)for(const service of CITY_TRAIN_SERVICES){
      const now=cityTrainPose(0,t,service.seed),previous=cityTrainPose(0,t-1,service.seed);
      if(now.stoppedAt===s.side&&previous.stoppedAt!==s.side)arrivals.push(t);
      assert.equal(now.progress,stationTrackProgresses(s)[now.track-1]);
      if(now.stoppedAt===s.side){assert.ok(now.x-now.length/2>=s.left);assert.ok(now.x+now.length/2<=s.right);}
    }
    assert.deepEqual(arrivals,[0,20,40,60,80,100]);
  }
});

test('rail passenger crowds occupy all four platform bands at the right height, move and wait without jumps',()=>{
  for(const side of [-1,1] as const){
    const s=cityStation(city(0,side)),bands=stationPlatformBands(s),tracks=stationTrackProgresses(s);
    let waiting=0,moving=0;let previous=stationPassengers(s,0);
    for(let t=.25;t<=120;t+=.25){
      const people=stationPassengers(s,t);assert.equal(people.length,4*PASSENGERS_PER_PLATFORM);
      assert.equal(new Set(people.map(p=>p.id)).size,people.length);
      for(const band of bands)assert.equal(people.filter(p=>p.progress>band.from&&p.progress<band.to).length,PASSENGERS_PER_PLATFORM);
      for(const [i,p] of people.entries()){
        assert.equal(p.y,CITY_STATION_PLATFORM_HEIGHT);
        assert.ok(p.x>s.left+3&&p.x<s.right-3);
        assert.ok(tracks.every(track=>Math.abs(p.progress-track)>2.1));
        assert.ok(Math.hypot(p.x-previous[i].x,p.progress-previous[i].progress)<.65,'passenger teleported');
        assert.equal(p.id,previous[i].id);if(p.moving)moving++;else waiting++;
      }previous=people;
    }assert.ok(moving>0&&waiting>0);
  }
  assert.equal(stationPassengersNear(city(0,1).progress-84,0).length,MAX_STATION_PASSENGERS);
  assert.equal(stationPassengersNear(city(0,1).progress+1000,0).length,0);
});

test('train swept envelopes clear the station furniture and city buildings',()=>{
  for(const id of [-3,0,3]){
    const {west,east}=cityStationPair(id),maxLength=Math.max(...CITY_TRAIN_SERVICES.map(service=>service.length)),left=(west.left+west.right)/2-maxLength/2,right=(east.left+east.right)/2+maxLength/2;
    for(const side of [-1,1] as const){const c=city(id,side);
      for(const b of [...cityBoxes(c),...cityStationBoxes(c)]){
        if(!b.solid||b.x+b.width/2<=left||b.x-b.width/2>=right||b.y+b.height/2<=CITY_STATION_PLATFORM_HEIGHT+.03||b.y-b.height/2>=CITY_STATION_PLATFORM_HEIGHT+2.7)continue;
        assert.ok(stationTrackProgresses(west).every(p=>Math.abs(p-b.progress)>=b.length/2+1.65),b.id);
      }
    }
  }
});
