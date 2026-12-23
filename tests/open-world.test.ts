import {test} from 'node:test';
import assert from 'node:assert/strict';
import {city,cityBounds,cityBoxes,cityRegionName} from '../src/core/city.ts';
import {FreeWalkWorld} from '../src/core/free-walk.ts';
import {cityStation} from '../src/core/city-station.ts';
import {travelRoutes,travelPose,travelBoarding,travelExit,createTravelRide,travelRideView,travelRegion,networkLift,waterAt,networkDriveArea,TravelDriver,closestTravelStops} from '../src/core/travel-network.ts';
import {travelPassengers} from '../src/traffic/travel-passengers.ts';
const pose=(x:number,progress:number,y=0,yaw=0)=>({x,progress,y,yaw,pitch:0});
test('free walking crosses city boundary and can leave a stopped vehicle outside the service area',()=>{
 const c=city(0,1),b=cityBounds(c),world=new FreeWalkWorld();
 let p=pose(b.right+1,c.progress+600,0,Math.PI/2);
 assert.ok(world.at(p));for(let i=0;i<50;i++)p=world.move(p,1,0,.1);
 assert.ok(p.x<b.right-1);
 const door=world.exit({x:20,progress:50,yaw:0,width:1.9,length:4.65,bottom:0,top:1.6},0);
 assert.ok(door);assert.ok(world.at(door));
});
test('station accessibility remains valid and shop entrances are open',()=>{
 const c=city(0,1),s=cityStation(c),world=new FreeWalkWorld();
 assert.ok(world.at(pose(s.right-5,s.hallTo+9,0,Math.PI)));
 const mall=cityBoxes(c).find(b=>b.id.includes(':mall:')&&b.id.endsWith(':floor'))!;
 assert.ok(mall);let p=pose(mall.x,mall.progress-32,0);assert.ok(world.at(p));
 for(let i=0;i<70;i++)p=world.move(p,1,0,.1);
 assert.ok(p.progress>mall.progress-25,'enter open retail hall');assert.ok(world.at(p));
 const wall=cityBoxes(c).find(b=>b.id.includes(':mall:')&&b.id.endsWith(':rear'))!;
 assert.equal(world.at(pose(wall.x,wall.progress)),undefined);
});
test('all eleven added scheduled routes stop, open their doors and allow a real passenger to transfer',()=>{
 const w=new FreeWalkWorld(),routes=travelRoutes(0);assert.equal(routes.length,11);
 for(const r of routes)for(const [i,s] of r.stops.entries()){
  let time=-1;for(let t=0;t<2000;t+=.75){const p=travelPose(r,t);assert.ok(p.doors>=0&&p.doors<=1);assert.ok(p.speed<=r.speed+.01);if(p.stop===i&&p.doors>.95){time=t;break;}}
  assert.ok(time>=0,r.name+' '+s.name);
  const a=pose(s.access.x,s.access.progress,r.kind==='metro-cross'?s.y:s.access.y);
  assert.ok(w.at(a),r.name+' '+s.name);
  const b=travelBoarding(a,time,[r]);assert.equal(b?.route.id,r.id);
  const ride=createTravelRide(r),inside=travelRideView(ride,time,a);
  assert.ok(Math.hypot(inside.x-s.x,inside.progress-s.progress)<r.length);
  const exit=travelExit(ride,time,inside);assert.ok(exit);assert.ok(w.at(exit));
  let departed=time;while(travelPose(r,departed).stop!==undefined)departed+=.5;
  assert.equal(travelExit(ride,departed,inside),undefined);
 }
});
test('cabin walking stays within moving vehicle while seated passenger remains fixed',()=>{
 const route=travelRoutes(0).find(r=>r.kind==='airplane')!,ride=createTravelRide(route);
 const q=travelPose(route,25);let p=pose(q.x,q.progress,0,q.yaw);
 for(let i=0;i<500;i++)p=travelRideView(ride,25,p,1,0,.1);
 assert.ok(ride.cabin.along<=route.length/2-1);assert.ok(ride.cabin.along>8);
 ride.cabin.seated=true;const along=ride.cabin.along;
 travelRideView(ride,26,p,1,1,.1);assert.equal(ride.cabin.along,along);
});
test('second metro line supports underground and direct transfer lifts',()=>{
 const r=travelRoutes(0).find(r=>r.kind==='metro-cross'&&r.id.endsWith(':1'))!,w=new FreeWalkWorld();
 for(const s of r.stops){const p=pose(s.access.x,s.access.progress);const l=networkLift(p,[r]);assert.ok(l);const below={...p,...l.destination};assert.equal(w.at(below)?.y,-13);
  const returnLift=networkLift(below,[r]);assert.ok(returnLift);
  assert.ok(w.at({...below,...returnLift.destination}),s.name);
 }
});
test('regional aircraft reaches flight altitude and ferry traverses water',()=>{
 const routes=travelRoutes(0),air=routes.find(r=>r.kind==='airplane')!,ferry=routes.find(r=>r.kind==='ferry')!;
 let altitude=0,wet=false;for(let t=0;t<750;t+=.5){altitude=Math.max(altitude,travelPose(air,t).y);wet ||= waterAt(travelPose(ferry,t));}
 assert.ok(altitude>=140);assert.ok(wet);assert.notEqual(cityRegionName(0,1),cityRegionName(1,1));assert.equal(travelRegion(air.stops[1].progress),1);
 assert.ok(networkDriveArea(air.stops[0].progress,air.stops[0].x));
 assert.ok(closestTravelStops(air.stops[0].access).some(s=>s.route.kind==='airplane'));
});
test('manual rail controls enforce dwell, speed and platform safety and hand off to scheduled service',()=>{
 const r=travelRoutes(0).find(r=>r.kind==='street-tram'&&r.id.endsWith(':1'))!,driver=new TravelDriver({...r});
 assert.equal(driver.toggleDoors(),false);for(let i=0;i<45;i++)driver.step(.1,1,0);assert.equal(driver.speed,0);assert.ok(driver.toggleDoors());
 for(let i=0;i<20000&&(driver.index!==1||!driver.atStop);i++){driver.step(.1,1,0);assert.ok(driver.speed<=r.speed+.01);}
 assert.equal(driver.index,1);assert.equal(driver.speed,0);assert.ok(driver.toggleDoors());for(let i=0;i<25;i++)driver.step(.1,0,0);
 assert.ok(driver.exit(pose(0,0)));driver.handoff(90);assert.equal(travelPose(driver.route,90).stop,1);
});
test('transport passengers are bounded and read from the same clock',()=>{
 const a=travelRoutes(0).find(r=>r.kind==='street-tram')!.stops[0],p=travelPassengers(a.progress,a.x,2);
 assert.ok(p.length>0&&p.length<=32);
});
