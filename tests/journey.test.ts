import {test} from 'node:test';
import assert from 'node:assert/strict';
import {city,cityGridColumns,cityGridRows,citySignalOffset,citySignalPhase} from '../src/core/city.ts';
import {stationShops} from '../src/core/station-hub.ts';
import {cityStation} from '../src/core/city-station.ts';
import {stationWalkAt,stationWalkWorld} from '../src/core/station-walking.ts';
import {FreeWalkWorld} from '../src/core/free-walk.ts';
import {travelRoutes,travelPose,passingExpress,passingBlock,airportFacilities} from '../src/core/travel-network.ts';
import {advanceAirport,airportPassReady,airportStages,requestTaxi,taxiDestinations,boardRequestedTaxi,ferryLoadingPoint,ferryForCar,ferryCarPose,cityJourneyPath,destinations,parseSave,type GameSave} from '../src/core/journey.ts';
import {pedestrianSchedule,sidewalkPeople} from '../src/traffic/sidewalk-people.ts';

test('0.4.69 outer signal coordination retains all-red protection at every junction',()=>{
 const c=city(0,1),cols=cityGridColumns(c),rows=cityGridRows(c);const offsets=new Set<number>();
 for(const x of cols)for(const p of rows){
  const offset=citySignalOffset(c.id,x,p);offsets.add(offset);
  for(let t=0;t<52;t++){
   const a=citySignalPhase(t,c.id,'x',offset),b=citySignalPhase(t,c.id,'progress',offset);
   assert.ok(!(a==='green'&&b==='green'));
  }
 }
 assert.ok(offsets.size>=4);
 assert.equal(citySignalOffset(c.id,c.columns[0],c.progress),0);
});
test('0.4.70 an independent express line passes the regional train without crossing its centreline',()=>{
 for(const r of travelRoutes(0).filter(r=>r.kind==='regional-rail')){
  const e=passingExpress(r)!;assert.ok(e.through);assert.equal(passingExpress(r),e);
  let seen=false;
  for(let t=0;t<900;t+=.25){
   const local=travelPose(r,t),express=travelPose(e,t);
   assert.ok(Math.hypot(local.x-express.x,local.progress-express.progress)>3.6);
   const block=passingBlock(r,t)!;
   if(block.throughOccupied){assert.equal(block.throughSignal,'STOP');assert.equal(block.switchLocked,true);}
   if(local.stop===1&&Math.abs(local.progress-express.progress)<150)seen=true;
  }
  assert.ok(seen);
 }
});
test('0.4.71 new station arcade counters are accessible from the hall',()=>{
 for(const side of [-1,1] as const){const s=cityStation(city(0,side)),w=stationWalkWorld(s);assert.ok(stationShops(s).length>=8);
  for(const shop of stationShops(s))assert.ok(stationWalkAt(w,{x:shop.x,progress:shop.progress+2,y:0,yaw:0,pitch:0}),shop.name);}
});
test('0.4.72 all terminal services are walkable; boarding pass requires ordered stages',()=>{
 const world=new FreeWalkWorld();let pass;
 assert.equal(advanceAirport(undefined,0,'security'),undefined);
 for(const f of airportFacilities(0)){assert.ok(world.at({...f,yaw:0,pitch:0}),f.name);}
 for(const stage of airportStages){pass=advanceAirport(pass,0,stage);assert.ok(pass);}
 assert.ok(airportPassReady(pass,0));assert.ok(!airportPassReady(pass,1));
});
test('0.4.73 loading eligibility follows the real ferry and deck follows ship motion',()=>{
 const r=travelRoutes(0).find(r=>r.kind==='ferry')!,bay=ferryLoadingPoint(r,0);
 assert.equal(ferryForCar(bay,0)?.route.id,r.id);
 const a=ferryCarPose(r,10),b=ferryCarPose(r,50);assert.equal(a.y,4);assert.notDeepEqual(a,b);
 assert.ok(Math.abs(ferryCarPose(r,0,8).progress-travelPose(r,0).progress)<=8.01);
});
test('0.4.74 ordered taxi arrives, waits, departs only on boarding and terminates at the chosen stand',()=>{
 const r=travelRoutes(0).find(r=>r.kind==='taxi')!,pickup=r.stops[0].access;
 const options=taxiDestinations(pickup);assert.equal(options.length,2);
 const trip=requestTaxi(pickup,1,100)!;
 assert.equal(travelPose(trip,105).stop,undefined);assert.equal(travelPose(trip,1000).stop,0);
 assert.equal(boardRequestedTaxi(trip,pickup,105),false);assert.equal(boardRequestedTaxi(trip,pickup,110),true);
 assert.equal(travelPose(trip,10000).stop,1);assert.equal(trip.stops[1].name,options[1].name);
 assert.ok(!boardRequestedTaxi(trip,pickup,10001));
});
test('0.4.75 GPS catalogue and orthogonal routes are deterministic',()=>{
 const d=destinations(0);assert.equal(d.length,9);assert.equal(new Set(d.map(x=>x.id)).size,d.length);
 const p=cityJourneyPath(d[0],d[1]);assert.deepEqual(p[0],d[0]);assert.equal(p.at(-1)!.x,d[1].x);assert.equal(p.at(-1)!.progress,d[1].progress);
 for(let i=1;i<p.length;i++)assert.ok(p[i].x===p[i-1].x||p[i].progress===p[i-1].progress);
});
test('0.4.76 commuter schedules change purpose and density with time',()=>{
 assert.equal(pedestrianSchedule(1,8*60).purpose,'work');assert.equal(pedestrianSchedule(1,17*60).purpose,'home');
 const c=city(0,1),x=cityGridColumns(c)[5];assert.ok(sidewalkPeople(c.progress,x,15,24,480).length>=sidewalkPeople(c.progress,x,15,24,120).length);
});
test('0.4.77 saved journeys round trip and reject malformed positions and state',()=>{
 const save:GameSave={schema:1,version:'0.4.77',mode:'car',car:{x:4,progress:100,y:.75,yaw:0,kind:'car',fuel:30,health:90,temperature:85,distance:250,doubleDecker:false,articulated:false},time:20,tripCount:3,destination:destinations(0)[0].id};
 assert.deepEqual(parseSave(JSON.stringify(save)),save);
 assert.equal(parseSave(JSON.stringify({...save,car:{...save.car,progress:Infinity}})),undefined);
 assert.equal(parseSave(JSON.stringify({...save,mode:'walk'})),undefined);
 assert.equal(parseSave(JSON.stringify({...save,destination:'invalid'})),undefined);
});
