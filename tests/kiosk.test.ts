import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serviceArea} from '../src/core/service-area.ts';
import {junction} from '../src/core/road-network.ts';
import {insideKiosk,kioskPoint,kioskPose,kioskLocal,nearbyProduct,PRODUCTS} from '../src/core/kiosk.ts';
import {canExitCar,exitPoint,walkClear,walkObstacles,walkRoute,walkSegment,moveWalk,distance} from '../src/core/walking.ts';
import {rainSheltered,rainSheltersNear} from '../src/core/rain-shelter.ts';
import {StationTraffic} from '../src/traffic/station-traffic.ts';
import {STEP} from '../src/core/driving.ts';
import {roadX} from '../src/core/guardrails.ts';

test('actual kiosk geometry permits walking through the doorway but not through walls or shelves',()=>{
  for(let id=-5;id<=5;id++){
    const area=serviceArea(id),obstacles=walkObstacles(area.boxes),outside=kioskPoint(id,-6,0),inside=kioskPoint(id,0,0);
    assert.ok(walkClear(id,outside,obstacles));assert.ok(walkSegment(id,outside,inside,obstacles));
    assert.ok(!insideKiosk(id,outside));assert.ok(insideKiosk(id,inside));
    assert.ok(!walkSegment(id,kioskPoint(id,-6,5),kioskPoint(id,0,5),obstacles));
    for(const p of PRODUCTS)assert.ok(!walkClear(id,kioskPoint(id,p.u,p.v),obstacles));
    assert.ok(rainSheltered(rainSheltersNear(inside.progress),{...inside,y:1.68}));
    assert.ok(Math.abs(kioskLocal(id,inside).u)<1e-9);
  }
});
test('player exit is restricted to a stationary upright secured car in the forecourt with engine off',()=>{
  const bay=serviceArea(0).carParking[0],op={selector:'P',parkingBrake:false,running:false} as const;
  assert.ok(canExitCar(bay,0,1,op));assert.ok(!canExitCar(bay,.2,1,op));assert.ok(!canExitCar(bay,0,.5,op));
  assert.ok(!canExitCar(bay,0,1,{...op,running:true}));assert.ok(!canExitCar(bay,0,1,{...op,selector:'D'}));
  assert.ok(!canExitCar({x:0,progress:0},0,1,op));assert.ok(canExitCar(bay,0,1,{...op,selector:'N',parkingBrake:true}));
  const car={...bay,width:1.9,length:4.65};const obstacles=[...walkObstacles(serviceArea(0).boxes),car];
  const exit=exitPoint(0,car,obstacles);assert.ok(exit);assert.ok(walkClear(0,exit,obstacles));
  const enclosed={...car,width:15,length:15};assert.equal(exitPoint(0,car,[...obstacles,enclosed]),undefined);
});
test('walk movement is bounded, normalized and cannot tunnel through walls',()=>{
 const obstacles=walkObstacles(serviceArea(0).boxes),k=kioskPose(0),start={...kioskPoint(0,-6,5),yaw:k.yaw-Math.PI/2,pitch:0};
 const next=moveWalk(0,start,1,1,.1,obstacles);assert.ok(distance(start,next)<=.165+1e-8);
 let p=start;for(let i=0;i<120;i++)p=moveWalk(0,p,1,0,STEP,obstacles);
 assert.ok(!insideKiosk(0,p));assert.ok(walkClear(0,p,obstacles));
});
test('parking-to-kiosk walking routes avoid shared obstacles on curved roads',()=>{
 for(const id of [-5,0,5]){const area=serviceArea(id),park=area.carParking[1],car={...park,width:1.9,length:4.65};const obstacles=[...walkObstacles(area.boxes),car];const start=exitPoint(id,car,obstacles)!;const end=kioskPoint(id,0,2);const route=walkRoute(id,start,end,obstacles);assert.ok(route);assert.ok(insideKiosk(id,route.at(-1)!));for(let i=1;i<route.length;i++)assert.ok(walkSegment(id,route[i-1],route[i],obstacles));}
});
test('looking at nearby products exposes names and prices, not distant or rear-facing products',()=>{
 const p=PRODUCTS[0],product=kioskPoint(0,p.u,p.v),eye=kioskPoint(0,0,p.v);const yaw=-Math.atan2(product.x-eye.x,product.progress-eye.progress);
 assert.equal(nearbyProduct(0,{...eye,yaw,pitch:0}),p);assert.notEqual(nearbyProduct(0,{...eye,yaw:yaw+Math.PI,pitch:0}),p);
 assert.equal(nearbyProduct(0,{...kioskPoint(0,0,11),yaw:0,pitch:0}),undefined);assert.ok(PRODUCTS.every(p=>p.price>0));
});
test('AI shoppers enter kiosk, return to their own parked vehicles, then cars depart',()=>{
 const station=new StationTraffic(),base=junction(0).serviceStart,player={progress:base+150,offset:0,speed:0};
 station.step(player,[],true);const initial=new Set(station.pedestrians.map(p=>p.id));assert.equal(initial.size,2);
 const visited=new Set<string>(),returned=new Set<string>(),departed=new Set<string>();
 for(let i=0;i<600/STEP;i++){station.step(player,[],true);if(i%60!==0)continue;const people=station.pedestrians;for(const p of people){if(!initial.has(p.id))continue;assert.equal(station.vehicles.find(v=>v.id===p.id)?.speed,0);if(insideKiosk(0,p))visited.add(p.id);}for(const id of initial){if(visited.has(id)&&!people.some(p=>p.id===id))returned.add(id);if(returned.has(id)&&station.vehicles.some(v=>v.id===id&&v.speed>0))departed.add(id);}}
 assert.equal(visited.size,2);assert.equal(returned.size,2);assert.equal(departed.size,2);
});
