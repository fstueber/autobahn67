import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cityStationPair} from '../src/core/city-station.ts';
import {cityBusRoute} from '../src/core/city-transit.ts';
import {stationWalkWorld,stationWalkAt} from '../src/core/station-walking.ts';
import {stationShops,stationShopNear} from '../src/core/station-hub.ts';
import {trainRidePose,walkInsideTrain,toggleTrainSeat,type TrainRide} from '../src/core/train-ride.ts';
test('station shops and both Hbf bus stops have walkable approaches',()=>{
 for(const s of Object.values(cityStationPair(0))){
   const world=stationWalkWorld(s);
   for(const shop of stationShops(s)){const p={x:shop.x,progress:shop.progress+2,y:0,yaw:0,pitch:0};assert.ok(stationWalkAt(world,p));assert.equal(stationShopNear(s,p)?.name,shop.name);}
   const stop=cityBusRoute(0,s.side).stops.find(s=>s.name.endsWith('Bahnhof'))!;
   assert.ok(stationWalkAt(world,{x:stop.curbX,progress:stop.progress,y:0,yaw:0,pitch:0}));
 }
});
test('passengers can stand, walk through coach gangways and sit',()=>{
 const ride:TrainRide={cityId:0,track:1,doorOffset:0,platformSide:1};
 let p=trainRidePose(ride,5,{yaw:-Math.PI/2,pitch:0});
 toggleTrainSeat(ride);assert.equal(ride.seated,false);const x=p.x;
 for(let i=0;i<130;i++)p=walkInsideTrain(ride,5,p,1,0,.1);
 assert.ok(p.x-x>19);assert.ok(Math.abs(ride.localP!)<.4);
 toggleTrainSeat(ride);assert.equal(ride.seated,true);
 const seated=trainRidePose(ride,5,p);assert.equal(walkInsideTrain(ride,5,p,1,0,.1).x,seated.x);
});
import {RailOperator,mainRailLine} from '../src/core/rail-operator.ts';
test('operator requires door dwell, obeys authority, arrives and reverses',()=>{
 const driver=new RailOperator(mainRailLine(0,2));const start=driver.x;
 assert.equal(driver.toggleDoors(),false);
 for(let i=0;i<40;i++)driver.step(.1,1,0);assert.equal(driver.x,start);assert.equal(driver.toggleDoors(),true);
 for(let i=0;i<20000&&! (driver.nextIndex===1&&driver.atStop);i++){driver.step(.1,1,0);assert.ok(driver.speed<=80/3.6+.001);}
 assert.equal(driver.nextIndex,1);assert.equal(driver.x,driver.line.stops[1].x);assert.equal(driver.speed,0);
 assert.equal(driver.toggleDoors(),true);
 for(let i=0;i<50;i++)driver.step(.1,1,0);assert.equal(driver.speed,0);assert.equal(driver.toggleDoors(),true);
 for(let i=0;i<30;i++)driver.step(.1,1,0);assert.equal(driver.direction,-1);assert.ok(driver.x<driver.line.stops[1].x);
});
import {city,cityBounds,cityGridColumns,cityGridRows,cityRoad} from '../src/core/city.ts';
import {urbanRailLine,urbanRailPose,urbanAccess,urbanFloor} from '../src/core/urban-rail.ts';
import {urbanBoarding,urbanExitPose,useUrbanLift,urbanLiftNear,urbanRidePose} from '../src/core/urban-ride.ts';
test('each large city has 14 by 13 streets and five tram and metro stops',()=>{
 for(const side of [-1,1] as const){
  const c=city(0,side),b=cityBounds(c);assert.equal(cityGridColumns(c).length,14);assert.equal(cityGridRows(c).length,13);
  assert.ok((b.right-b.left)*(b.to-b.from)>2e6);
  for(const kind of ['tram','metro'] as const){
   const line=urbanRailLine(c,kind);assert.equal(new Set(line.stops.map(s=>s.x)).size,5);assert.ok(Math.abs(line.stops[4].x-line.stops[0].x)>1000);
   const world=stationWalkWorld(side===1?cityStationPair(0).east:cityStationPair(0).west);
   for(const [i,s] of line.stops.entries()){
    const a=urbanAccess(line,i),ground={...a,y:0,yaw:0,pitch:0};
    assert.ok(urbanLiftNear(world,ground),s.name);
    const platform=useUrbanLift(world,ground);assert.ok(platform,s.name);assert.equal(platform.y,urbanFloor(line));
    const back=useUrbanLift(world,platform);assert.ok(back,s.name);assert.equal(back.y,0);
   }
   const visits=new Set<number>();let count=0;
   for(let t=0;t<1600;t+=.5){const pose=urbanRailPose(line,t);if(pose.doors>.95&&pose.stoppedAt!==undefined){
    const p={x:pose.x,progress:line.progress+3,y:urbanFloor(line),yaw:0,pitch:0};
    const ride=urbanBoarding(world,p,t);assert.ok(ride);assert.ok(urbanExitPose(world,ride,t,p));assert.equal(urbanRidePose(ride,t,p).y,urbanFloor(line)+.2);visits.add(pose.stoppedAt);count++;
   }}
   assert.equal(visits.size,5);assert.ok(count>0);
   const driver=new RailOperator(line);for(let i=0;i<50;i++)driver.step(.1,0,0);assert.ok(driver.toggleDoors());
   for(let i=0;i<30000&&!(driver.nextIndex===1&&driver.atStop);i++)driver.step(.1,1,0);
   assert.equal(driver.x,line.stops[1].x);
  }
 }
});

import {cityBusPoseAt, CityBusService,suburbanBusStopsNear} from '../src/core/city-transit.ts';
import {urbanPassengers,MAX_URBAN_PEOPLE} from '../src/traffic/urban-passengers.ts';
test('four hundred lines cover the entire outer ring with aligned stops',()=>{
 for(const side of [-1,1] as const){
  const c=city(0,side),route=cityBusRoute(0,side,true);
  assert.equal(route.stops.length,24);assert.ok(route.length>5500);
  assert.equal(new Set(route.stops.map(s=>s.id)).size,24);
  for(const stop of route.stops){const pose=cityBusPoseAt(route,stop.distance);
    assert.ok(cityRoad(pose.progress,pose.x));assert.ok(Math.abs(pose.x-stop.x)<.001);assert.ok(Math.abs(pose.progress-stop.progress)<.001);
  }
  for(let d=0;d<route.length;d+=2){const p=cityBusPoseAt(route,d);assert.ok(cityRoad(p.progress,p.x),JSON.stringify(p));}
  const service=new CityBusService(0,side,side===1?'401':'402','test',0,75,true);
  assert.equal(service.stops.length,24);
  assert.ok(suburbanBusStopsNear(c.progress-720,c.progress+720).some(s=>s.side===side&&s.id===route.stops[0].id));
 }
});
test('urban platform passengers are bounded and use platform height',()=>{
 const line=urbanRailLine(city(0,1),'metro');
 for(let t=0;t<45;t+=.25){
 const people=urbanPassengers([line],t,line.stops[0].x);
 assert.ok(people.length>0&&people.length<=MAX_URBAN_PEOPLE);
 for(const p of people){assert.equal(p.y,urbanFloor(line));assert.ok(p.progress>line.progress+1.85&&p.progress<line.progress+5.7);}
 }
});

import {metropolisTrafficLimit} from '../src/traffic/city-traffic.ts';
test('metropolis density follows rush hour and night',()=>{
 assert.ok(metropolisTrafficLimit(8*60)>metropolisTrafficLimit(12*60));
 assert.ok(metropolisTrafficLimit(17*60)>metropolisTrafficLimit(23*60));
 assert.equal(metropolisTrafficLimit(0),metropolisTrafficLimit(1440));
});
