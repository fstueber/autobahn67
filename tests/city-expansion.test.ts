import { test } from 'node:test';
import assert from 'node:assert/strict';
import {city,cityParkingAt,cityBoxes,cityParkingBays,cityTerminal,cityRoad,CITY_PARKING_HEIGHT} from '../src/core/city.ts';
import {CityBusService, cityBusRoute, atCityBusStop} from '../src/core/city-transit.ts';
import {BUS_PROFILE,DOUBLE_DECKER_PROFILE,ARTICULATED_REAR,ARTICULATED_PROFILE,articulatedRearPosition,vehicleProfile} from '../src/core/vehicle.ts';
import {CityTraffic} from '../src/traffic/city-traffic.ts';
import {CityTransitTraffic} from '../src/traffic/city-transit.ts';
import {CityParkingTraffic,cityParkingVisit,cityParkingPose,MAX_CITY_PARKING_TRAFFIC} from '../src/traffic/city-parking-traffic.ts';
import {Traffic,trafficPose,MAX_SCENE_TRAFFIC} from '../src/traffic/traffic.ts';
import {detectOffences} from '../src/core/regulations.ts';
import {roadOffset,STEP} from '../src/core/driving.ts';

test('double decker raises the physical envelope and mass without changing suspension contact or driver eye height',()=>{
  const a=BUS_PROFILE,b=DOUBLE_DECKER_PROFILE;
  assert.equal(vehicleProfile('bus',true),b);assert.equal(vehicleProfile('bus'),a);
  assert.ok(b.mass>a.mass&&b.maxSpeed<a.maxSpeed&&b.maxSteer<a.maxSteer);
  assert.ok(Math.abs(b.spawnY+b.halfHeight-4.28)<1e-8);
  assert.ok(Math.abs(b.spawnY+b.wheelY-a.spawnY-a.wheelY)<1e-8);
  assert.ok(Math.abs(b.spawnY+b.eye[1]-a.spawnY-a.eye[1])<1e-8);
  const s=new CityBusService(0,1,undefined,'double',0,100);assert.equal(s.capacity,100);
  assert.ok(atCityBusStop({...s.next,y:b.spawnY,speed:0},s.next));
});
test('off-street bus terminals have connected platforms and the route enters the independent lane',()=>{
  for(const id of [-5,0,5])for(const side of [-1,1] as const){const c=city(id,side),t=cityTerminal(c),route=cityBusRoute(id,side);
    for(const s of route.stops.slice(0,2)){assert.equal(s.x,t.lane);assert.ok(s.x-c.columns[0]>15);assert.ok(cityRoad(s.progress,s.x));assert.ok(!cityRoad(s.progress,s.curbX));}
    assert.ok(cityBoxes(c).some(b=>b.id.endsWith('terminal-hall')&&b.solid));
  }
});
test('parking route climbs and descends ramps, visits a marked bay, and clears solid boxes',()=>{
  for(const id of [-5,0,5])for(const side of [-1,1] as const){const c=city(id,side),r=cityParkingVisit(c),bay=cityParkingPose(r,r.parkAt);
    assert.deepEqual({x:bay.x,progress:bay.progress,y:bay.y},r.bay);assert.equal(bay.y,CITY_PARKING_HEIGHT);
    assert.ok(cityParkingBays(c).some(b=>b.x===bay.x&&b.progress===bay.progress&&b.y===bay.y));
    let reversing=0;for(let d=0;d<r.length;d+=.25){const p=cityParkingPose(r,d);assert.ok(cityParkingAt(p.progress,p.x,p.y+.75));if(p.reverse)reversing++;
      for(const b of cityBoxes(c).filter(b=>b.solid&&Math.abs(b.y-p.y-.75)<b.height/2+.56)){
        const dx=b.x-p.x,dp=b.progress-p.progress,co=Math.cos(p.yaw),s=Math.sin(p.yaw);
        assert.ok(Math.abs(dx)>b.width/2+.95*Math.abs(co)+2.325*Math.abs(s)||Math.abs(dp)>b.length/2+.95*Math.abs(s)+2.325*Math.abs(co)||Math.abs(dx*co+dp*s)>.95+b.width/2*Math.abs(co)+b.length/2*Math.abs(s)||Math.abs(-dx*s+dp*co)>2.325+b.width/2*Math.abs(s)+b.length/2*Math.abs(co),b.id);
      }
    }assert.ok(reversing>10);
  }
});
test('parking visitors complete visits and respawn, with parked cars on both floors',()=>{
  const p=city(0,1).progress,player={progress:p,offset:220,speed:0},t=new CityParkingTraffic(),ids=new Set<string>();let parked=0;
  for(let i=0;i<60*200;i++){t.step(player);assert.ok(t.vehicles.length<=MAX_CITY_PARKING_TRAFFIC);if(i%10)continue;for(const v of t.vehicles){if(v.id.startsWith('city-visit:')){ids.add(v.id);if(v.groundY===CITY_PARKING_HEIGHT&&v.speed===0)parked++;}}}
  assert.ok(ids.size>=4&&parked>100);assert.ok(t.vehicles.some(v=>v.groundY===0&&v.id.startsWith('city-park:')));assert.ok(t.vehicles.some(v=>v.groundY===CITY_PARKING_HEIGHT&&v.id.startsWith('city-park:')));
});
test('turning cars change heading continuously and complete right turns on city pavement',()=>{
  const p=city(0,1).progress,player={progress:p,offset:220,speed:0},t=new CityTraffic(),turns=new Set<string>();let finished=0;
  for(let i=0;i<60*200;i++){t.step(player,i*STEP,0);if(i%5)continue;for(const v of t.vehicles){const yaw=v.poseYaw??0,q=trafficPose(v,0);assert.ok(cityRoad(v.progress,q.x));if(Math.abs(Math.sin(yaw))>.15&&Math.abs(Math.cos(yaw))>.15){turns.add(v.id);assert.ok(v.speed<=4.51);}else if(turns.delete(v.id))finished++;}}
  assert.ok(finished>=5,`completed turns ${finished}`);
});
test('parked cars and moving visitors integrate into common snapshots with separate heights',()=>{
  const t=new Traffic(),p=city(0,1).progress;for(let i=0;i<20;i++)t.step({progress:p,offset:220,speed:0});
  const fleet=t.allVehicles();assert.ok(fleet.length<=MAX_SCENE_TRAFFIC);assert.ok(fleet.some(v=>v.id.startsWith('city-park:')&&v.groundY===CITY_PARKING_HEIGHT));assert.ok(t.sampleScene(p).some(v=>v.id.startsWith('city-visit:')));
});

test('left and right turns both complete with continuous headings',()=>{
  const p=city(0,1).progress,t=new CityTraffic(),last=new Map<string,number>(),turns=new Map<string,number>(),done=new Set<number>();
  for(let i=0;i<60*230;i++){
    t.step({progress:p,offset:220,speed:0},i*STEP,0);
    for(const v of t.vehicles){const yaw=v.poseYaw??0,old=last.get(v.id);last.set(v.id,yaw);if(old===undefined)continue;
      const delta=Math.atan2(Math.sin(yaw-old),Math.cos(yaw-old));
      if(Math.abs(delta)>1e-6)turns.set(v.id,(turns.get(v.id)??0)+delta);
      if(Math.abs(turns.get(v.id)??0)>1.55){done.add(Math.sign(turns.get(v.id)!));turns.delete(v.id);}
    }
  }
  assert.deepEqual([...done].sort(),[-1,1]);
});
test('connected parking routes start and end on city streets and can choose different bays',()=>{
  for(const side of [-1,1] as const){const c=city(0,side),b=cityParkingBays(c).filter(v=>v.y===CITY_PARKING_HEIGHT);const r=cityParkingVisit(c,undefined,true);
    assert.ok(cityRoad(r.points[0].progress,r.points[0].x));const end=r.points.at(-1)!;assert.ok(cityRoad(end.progress,end.x));
    const alt=b.find(v=>v.x===r.bay.x&&Math.abs(v.progress-r.bay.progress-3.1)<.01)!;assert.ok(alt);const other=cityParkingVisit(c,alt,true);assert.deepEqual(other.bay,alt);
    for(let d=0;d<other.length;d+=.2){const p=cityParkingPose(other,d);assert.ok(cityRoad(p.progress,p.x)||cityParkingAt(p.progress,p.x,p.y+.75));
      for(const b of cityBoxes(c).filter(b=>b.solid&&Math.abs(b.y-p.y-.75)<b.height/2+.56)){
        const dx=b.x-p.x,dp=b.progress-p.progress,co=Math.cos(p.yaw),s=Math.sin(p.yaw);
        assert.ok(Math.abs(dx)>b.width/2+.95*Math.abs(co)+2.325*Math.abs(s)||Math.abs(dp)>b.length/2+.95*Math.abs(s)+2.325*Math.abs(co)||Math.abs(dx*co+dp*s)>.95+b.width/2*Math.abs(co)+b.length/2*Math.abs(s)||Math.abs(-dx*s+dp*co)>2.325+b.width/2*Math.abs(s)+b.length/2*Math.abs(co),b.id);
      }
    }
  }
});

test('outer right-turn lane reaches the stop line and red light enforcement covers it',()=>{
  const c=city(0,1),x=c.columns[1]-6.1,p=c.progress-6.5;
  assert.ok(cityRoad(p,x));assert.ok(cityRoad(p,x-10));
  const a={progress:p,offset:roadOffset(x-.3,p),time:30,speed:30},b={progress:p,offset:roadOffset(x+.3,p),time:30+STEP,speed:30};
  assert.ok(detectOffences(a,b).some(e=>e.checkpoint.startsWith('city:')));
});

test('buses finish their loops while street-connected parking visitors use several bays',()=>{
  const p=city(0,1).progress,player={progress:p,offset:220,speed:0},cars=new CityTraffic(),buses=new CityTransitTraffic(),parking=new CityParkingTraffic(),ids=new Set<string>(),bays=new Set<string>();
  for(let i=0;i<60*450;i++){
    cars.step(player,i*STEP,0,[...buses.vehicles,...parking.vehicles]);buses.step(player,i*STEP,0,[...cars.vehicles,...parking.vehicles]);parking.step(player,[...cars.vehicles,...buses.vehicles]);
    if(i%60===0)for(const v of parking.vehicles.filter(v=>v.id.startsWith('city-visit:'))){ids.add(v.id);if(v.groundY===CITY_PARKING_HEIGHT&&v.speed===0)bays.add(`${v.offset}:${v.progress}`);}
  }
  assert.ok(ids.size>=4&&bays.size>=3);assert.ok(buses.runs.every(r=>r.service.completed>=1));
});

test('articulated calibration preserves the front bus and defines a separate 18 m envelope',()=>{
  assert.equal(vehicleProfile('bus',false,true),ARTICULATED_PROFILE);
  assert.equal(vehicleProfile('bus'),BUS_PROFILE);
  assert.equal(ARTICULATED_PROFILE.halfLength+ARTICULATED_REAR.frontAnchorZ-ARTICULATED_REAR.anchorZ+ARTICULATED_REAR.halfLength,18);
  for(const a of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){const r=articulatedRearPosition(10,20,a);assert.ok(Math.abs(Math.hypot(r.x-10,r.z-20)-9.2)<1e-8);}
});
