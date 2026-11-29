import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruralRoute,ruralCenter,ruralPaved,ruralBoxes,ruralLocalOffset,ruralSignalPhase,villageSideSignalPhase,villageSideStreet,VILLAGE_SIDE_REACH,villagePavement,villageParking } from '../src/core/rural-road.ts';
import { outsideRecoveryBounds,roadSurface } from '../src/core/road-network.ts';
import { roadOffset } from '../src/core/driving.ts';
import { VillageTraffic,villageCrossingClear,villageParkedCars,MAX_VILLAGE_TRAFFIC,MAX_VILLAGE_PEDESTRIANS } from '../src/traffic/village-traffic.ts';
import { RuralTraffic } from '../src/traffic/rural-traffic.ts';
import { Traffic, trafficPose, MAX_SCENE_TRAFFIC, type TrafficVehicle } from '../src/traffic/traffic.ts';
const profile={desiredSpeed:18,acceleration:1.5,comfortableBraking:2.5,headway:2,minimumGap:2,emergencyBraking:6};
function mainCar(r:ReturnType<typeof ruralRoute>,p:number,d:1|-1,speed:number):TrafficVehicle {
 return {id:'main',kind:'sedan',direction:d,lane:0,progress:p,offset:ruralLocalOffset(p,r,d),speed,color:0x222222,profile,acceleration:0,braking:false};
}
test('village streets connect both sides, stay within recovery bounds and do not intersect solid buildings',()=>{
 for(let id=-10;id<=10;id++){
  const r=ruralRoute(id);
  for(let d=-3.5;d<=3.5;d+=.5){const p=r.village+d;for(let o=-VILLAGE_SIDE_REACH;o<=VILLAGE_SIDE_REACH;o+=.5){assert.equal(roadSurface(p,ruralCenter(p,r)+o),'rural');assert.equal(outsideRecoveryBounds(p,ruralCenter(p,r)+o),false);}}
  assert.ok(!villageSideStreet(r.village+5,r));assert.ok(villagePavement(r.village+10,r));assert.ok(!villagePavement(r.village,r));
  for(const box of ruralBoxes(r).filter(b=>b.solid)){
   // Full footprint of each solid must avoid the transverse road.
   for(const a of [-box.width/2,box.width/2])for(const b of [-box.length/2,box.length/2]){
    const p=box.progress+a*Math.sin(box.yaw)-b*Math.cos(box.yaw),x=box.x+a*Math.cos(box.yaw)+b*Math.sin(box.yaw);
    if(villageSideStreet(p,r))assert.ok(Math.abs(roadOffset(x,p)-ruralCenter(p,r))>VILLAGE_SIDE_REACH);
   }
  }
  for(const car of villageParkedCars(r)){const side=Math.sign(car.offset-ruralCenter(car.progress,r));assert.ok(villageParking(car.progress,r,side));assert.ok(ruralPaved(car.progress,car.offset));}
 }
});
test('main and side signal phases never conflict and include clearance intervals',()=>{
 for(let id=-5;id<=5;id++)for(let t=0;t<46;t+=.25){
  const main=ruralSignalPhase(t,id),side=villageSideSignalPhase(t,id);
  if(side!=='red')assert.equal(main,'red');
  if(main!=='red')assert.equal(side,'red');
 }
 assert.equal(villageSideSignalPhase(28,0),'green');assert.equal(villageSideSignalPhase(39,0),'amber');assert.equal(villageSideSignalPhase(42,0),'red');
});
test('crossing gap checks respect both approaches and stationary vehicles behind the red stop line',()=>{
 const r=ruralRoute(0),p=r.village;
 for(const d of [-1,1] as const){
  assert.equal(villageCrossingClear(r,[mainCar(r,p-d*20,d,12)]),false);
  assert.equal(villageCrossingClear(r,[mainCar(r,p-d*130,d,12)]),true);
  assert.equal(villageCrossingClear(r,[mainCar(r,p-d*11,d,0)],undefined,true),true);
  assert.equal(villageCrossingClear(r,[mainCar(r,p-d*5,d,0)],undefined,true),false);
 }
});
test('side traffic waits through main green and crosses on side green without exceeding the population limit',()=>{
 const r=ruralRoute(0),v=new VillageTraffic(),p=r.village-160,player={progress:p,offset:ruralLocalOffset(p,r,1),speed:0};
 const cross=()=>v.vehicles.find(c=>c.id.includes(':cross:'));
 for(let i=0;i<60*12;i++)v.step(player,[],1,0);
 const waiting=cross()!;assert.ok(waiting);assert.ok(Math.abs(waiting.offset-ruralCenter(waiting.progress,r))>=9.99);assert.ok(waiting.speed<.1);
 let occupied=false,finished=false;
 for(let i=0;i<60*12;i++){
  v.step(player,[],30,0);assert.ok(v.vehicles.length<=MAX_VILLAGE_TRAFFIC);
  if(v.blockedRoute===r.id)occupied=true;
  if(!cross()){finished=true;break;}
 }
 assert.ok(occupied);assert.ok(finished);assert.equal(v.vehicles.length,2);
});
test('unsignalized side traffic yields to a close main-road vehicle, then proceeds',()=>{
 const r=ruralRoute(2),v=new VillageTraffic(),p=r.village-160,player={progress:p,offset:ruralLocalOffset(p,r,1),speed:0};
 for(let i=0;i<60*15;i++){v.step(player,[mainCar(r,r.village+25,-1,10)],1,0);assert.equal(v.blockedRoute,undefined);}
 let occupied=false;
 for(let i=0;i<60*9;i++){v.step(player,[],1,0);if(v.blockedRoute===r.id)occupied=true;}
 assert.ok(occupied);
});
test('village pedestrians remain on their pavements and stream out of the scene',()=>{
 const r=ruralRoute(0),p=r.village,v=new VillageTraffic(),player={progress:p-150,offset:ruralLocalOffset(p-150,r,1),speed:0};
 for(let i=0;i<300;i++){
  v.step(player,[],i*.5,0);assert.equal(v.pedestrians.length,MAX_VILLAGE_PEDESTRIANS);
  for(const person of v.pedestrians){const lateral=Math.abs(roadOffset(person.x,person.progress)-ruralCenter(person.progress,r));assert.ok(lateral>4.25&&lateral<6.2);assert.ok(villagePavement(person.progress,r));}
 }
 v.step({...player,progress:r.merge},[],151,0);assert.equal(v.pedestrians.length,0);assert.equal(v.vehicles.length,0);
});
test('main rural traffic stops for an occupied unsignalized junction',()=>{
 const r=ruralRoute(2),t=new RuralTraffic();
 const first=mainCar(r,r.exit,1,15);assert.ok(t.step(undefined,[{...first,offset:3.75}],0,0,r.exit).taken.has(first.id));
 let stopped=false;
 for(let i=0;i<60*250;i++){
  const car=t.vehicles[0];if(!car)break;
  t.step(undefined,[],i/60,0,car.progress,r.id);
  if(car.progress>r.village-30&&car.speed<.1){assert.ok(car.progress<=r.village-8-2.325);stopped=true;break;}
 }
 assert.ok(stopped);
});

test('village fleet participates in both scene and collision snapshots with stable floating-origin poses',()=>{
 const r=ruralRoute(0),p=r.village-120,t=new Traffic(),player={progress:p,offset:ruralLocalOffset(p,r,1),speed:0};
 t.step(player);
 const fleet=t.village.vehicles;assert.equal(fleet.length,3);
 const scene=t.sampleScene(p),all=t.allVehicles();assert.ok(scene.length<=MAX_SCENE_TRAFFIC);
 for(const v of fleet){
  assert.ok(scene.some(c=>c.id===v.id));assert.ok(all.some(c=>c.id===v.id));
  const a=trafficPose(v,0),b=trafficPose(v,2048);assert.equal(a.x,b.x);assert.equal(a.yaw,b.yaw);assert.equal(b.z-a.z,2048);
 }
});
