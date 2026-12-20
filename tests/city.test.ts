import { test } from 'node:test';
import assert from 'node:assert/strict';
import { city, cityBounds, cityStreets, cityBoxes, cityRoad, citySignalPhase, CITY_GROUND_HALF, CITY_STOP_LINE } from '../src/core/city.ts';
import { CityBusService, cityBusRoute, cityBusPoseAt, cityBusStopsNear, atCityBusStop, loopDistance } from '../src/core/city-transit.ts';
import { roadOffset, STEP } from '../src/core/driving.ts';
import { roadSurface, outsideRecoveryBounds } from '../src/core/road-network.ts';
import { interchange, crossroadEnds } from '../src/core/interchange.ts';
import { ruralRoute } from '../src/core/rural-road.ts';
import { speedLimitAt, detectOffences } from '../src/core/regulations.ts';
import { CityTraffic, MAX_CITY_TRAFFIC } from '../src/traffic/city-traffic.ts';
import { Traffic, trafficPose, MAX_SCENE_TRAFFIC } from '../src/traffic/traffic.ts';
import { CityTransitTraffic, MAX_CITY_TRANSIT_TRAFFIC, cityTransitPose } from '../src/traffic/city-transit.ts';
import { mapPath } from '../src/core/navigation.ts';
test('connected city streets remain paved, within recovery and ground bounds',()=>{
  for(let id=-20;id<=20;id++){
    const ends=crossroadEnds(interchange(ruralRoute(id)));assert.ok(ends[1]-ends[0]>1400);
    for(const side of [-1,1] as const){
      const c=city(id,side),b=cityBounds(c);assert.ok(b.left>-CITY_GROUND_HALF&&b.right<CITY_GROUND_HALF);
      for(const s of cityStreets(c))for(let v=s.from+.5;v<s.to;v+=5)for(const lane of [-2.35,2.35]){
        const x=s.axis==='x'?v:s.fixed+lane,p=s.axis==='x'?s.fixed+lane:v,o=roadOffset(x,p);
        assert.ok(cityRoad(p,x));assert.equal(roadSurface(p,o),'interchange');assert.equal(outsideRecoveryBounds(p,o),false);assert.equal(speedLimitAt(p,o),50);
      }
      for(const box of cityBoxes(c).filter(b=>b.solid))for(const x of [box.x-box.width/2,box.x,box.x+box.width/2])for(const p of [box.progress-box.length/2,box.progress,box.progress+box.length/2])assert.equal(cityRoad(p,x),false,box.id);
      assert.deepEqual(cityBoxes(c),cityBoxes(city(id,side)));assert.ok(cityBoxes(c).filter(b=>b.height>=60).length>3);
    }
    assert.ok(!mapPath(ruralRoute(id),'city').includes('NaN'));
  }
});
test('city signals protect perpendicular traffic and record player red light violations',()=>{
  for(let id=-3;id<=3;id++)for(let time=0;time<104;time+=.25){
    const a=citySignalPhase(time,id,'x'),b=citySignalPhase(time,id,'progress');
    if(a==='green'||a==='amber')assert.equal(b,'red');if(b==='green'||b==='amber')assert.equal(a,'red');
  }
  const c=city(0,1),p=c.progress-2.35,x=c.columns[1]-CITY_STOP_LINE;
  const sample=(x:number,time:number)=>({progress:p,offset:roadOffset(x,p),time,speed:30});
  assert.ok(detectOffences(sample(x-.25,30),sample(x+.25,30+STEP)).some(e=>e.checkpoint.startsWith('city:')));
  assert.ok(!detectOffences(sample(x-.25,5),sample(x+.25,5+STEP)).some(e=>e.checkpoint.startsWith('city:')));
});
test('city cars remain on pavement, stop and move, and maintain distinct positions',()=>{
  const t=new CityTraffic(),c=city(0,1),player={progress:c.progress,offset:220,speed:0};
  let stopped=0,moved=0;let previous=new Map<string,ReturnType<typeof trafficPose>>();
  for(let i=0;i<60*58;i++){
    t.step(player,i*STEP,0);assert.ok(t.vehicles.length<=MAX_CITY_TRAFFIC);if(i%15!==0)continue;
    const poses=t.vehicles.map(v=>({v,pose:trafficPose(v,0)}));assert.equal(new Set(poses.map(a=>a.v.id)).size,poses.length);
    for(const {v,pose} of poses){
      assert.ok(cityRoad(v.progress,pose.x));assert.ok(v.speed<=50/3.6+.01);if(v.speed<.2)stopped++;
      const prev=previous.get(v.id);if(prev&&Math.hypot(prev.x-pose.x,prev.z-pose.z)>.1)moved++;
      assert.ok(Math.abs(trafficPose(v,2048).z-pose.z-2048)<1e-8);
    }
    for(let a=0;a<poses.length;a++)for(let b=a+1;b<poses.length;b++){const p=poses[a].pose,q=poses[b].pose;assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>2,`${i} ${poses[a].v.id} ${poses[b].v.id}`);}
    previous=new Map(poses.map(({v,pose})=>[v.id,pose]));
  }
  assert.ok(t.vehicles.length>=20);assert.ok(stopped>100&&moved>100);
});
test('city fleet integrates with common collision and rendering snapshots',()=>{
  const t=new Traffic(),p=city(0,1).progress;for(let i=0;i<20;i++)t.step({progress:p,offset:220,speed:0});
  const vehicles=t.allVehicles(),v=vehicles.find(v=>v.id.startsWith('city:'))!;
  assert.ok(v);assert.ok(vehicles.length<=MAX_SCENE_TRAFFIC);assert.ok(t.sampleScene(p).some(x=>x.id===v.id));
  t.reportContact(v.id);t.step({progress:p,offset:220,speed:0});assert.ok(t.city.vehicles.find(x=>x.id===v.id)?.braking);
  t.step({progress:p+2000,offset:0,speed:0});assert.equal(t.city.vehicles.length,0);
});


test('city ring routes have eight unique stops each, continuous right turns and safe building clearance',()=>{
  for(const id of [-10,0,10])for(const side of [-1,1] as const){
    const c=city(id,side),route=cityBusRoute(id,side),boxes=cityBoxes(c).filter(b=>b.solid);
    assert.equal(route.stops.length,8);assert.equal(new Set(route.stops.map(s=>s.id)).size,8);
    assert.ok(route.length>1100&&route.length<1300);
    for(const s of route.stops){
      assert.ok(cityRoad(s.progress,s.x));assert.equal(cityRoad(s.progress,s.curbX),false);
      assert.ok(c.rows.every(p=>Math.abs(p-s.progress)>25));
      assert.ok(atCityBusStop({...s,y:1.83,speed:0},s));
      assert.equal(atCityBusStop({...s,y:-2,speed:0},s),false);
    }
    let prev=cityBusPoseAt(route,0);
    for(let d=.5;d<=route.length;d+=.5){
      const pose=cityBusPoseAt(route,d);assert.ok(cityRoad(pose.progress,pose.x));
      assert.ok(Math.hypot(pose.x-prev.x,pose.progress-prev.progress)<.51);
      assert.ok(Math.abs(Math.atan2(Math.sin(pose.yaw-prev.yaw),Math.cos(pose.yaw-prev.yaw)))<.09);
      // The entire bus footprint clears every solid building/support, including turns.
      for(const b of boxes){
        const dx=b.x-pose.x,dp=b.progress-pose.progress,c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
        assert.ok(Math.abs(dx)>b.width/2+1.275*Math.abs(c)+6*Math.abs(s)||Math.abs(dp)>b.length/2+1.275*Math.abs(s)+6*Math.abs(c)||Math.abs(dx*c+dp*s)>1.275+b.width/2*Math.abs(c)+b.length/2*Math.abs(s)||Math.abs(-dx*s+dp*c)>6+b.width/2*Math.abs(s)+b.length/2*Math.abs(c),b.id);
      }prev=pose;
    }
    const a=cityBusPoseAt(route,route.length-.01),b=cityBusPoseAt(route,.01);assert.ok(Math.hypot(a.x-b.x,a.progress-b.progress)<.021);
  }
  const p=city(0,1).progress,all=cityBusStopsNear(p-120,p+120);assert.equal(all.length,16);
  assert.deepEqual([...cityBusStopsNear(p-120,p),...cityBusStopsNear(p,p+120)].map(s=>s.id).sort(),all.map(s=>s.id).sort());
});
test('player city bus service boards, alights, locks doors and resets at the starting stop',()=>{
  const s=new CityBusService(0,1);const original=s.next.id;
  for(let n=0;n<9;n++){
    const stop=s.next,pose={...stop,y:1.83,speed:0};
    assert.equal(s.toggle({...pose,speed:2}).includes('Stop at'),true);assert.equal(s.held,false);
    assert.equal(s.toggle(pose),'Doors opening');assert.equal(s.held,true);assert.equal(s.eta(stop,pose),0);
    assert.equal(s.toggle(pose),'Passenger exchange in progress');
    let steps=0;while(s.busy&&steps++<2400)s.step(STEP,pose);
    assert.ok(!s.busy);assert.equal(s.toggle(pose),'Doors closing');
    while(s.held)s.step(STEP,pose);
    assert.notEqual(s.next.id,stop.id);
  }
  assert.equal(s.completed,1);assert.ok(s.transported>0&&s.alighted>0);
  s.resetAfterRecovery();assert.equal(s.next.id,original);assert.equal(s.riders.length,0);assert.equal(s.held,false);
});
test('four city buses complete ring services with real boarding and alighting alongside city cars',()=>{
  const t=new CityTransitTraffic(),cars=new CityTraffic(),player={progress:city(0,1).progress,offset:220,speed:0};
  let movingPeople=0,stopped=0,turns=0;
  for(let i=0;i<60*450;i++){
    cars.step(player,i*STEP,0,t.vehicles);t.step(player,i*STEP,0,cars.vehicles);
    assert.equal(t.vehicles.length,MAX_CITY_TRANSIT_TRAFFIC);
    if(i%30!==0)continue;
    for(const r of t.runs){const pose=cityTransitPose(r);assert.ok(cityRoad(pose.progress,pose.x));
      if(r.service.held){assert.ok(r.vehicle.speed<.31);stopped++;}
      if(Math.abs(Math.sin(pose.yaw))>.9)turns++;
      movingPeople+=r.service.people(pose).filter(p=>p.moving).length;
      for(const v of cars.vehicles){const q=trafficPose(v,0);assert.ok(Math.hypot(q.x-pose.x,-q.z-pose.progress)>3);}
    }
  }
  assert.ok(movingPeople>0&&stopped>0&&turns>0);assert.ok(t.runs.every(r=>r.service.completed>=1&&r.service.alighted>0));
  const stop=cityBusRoute(0,1).stops[3];const arrivals=t.arrivals(stop);assert.equal(arrivals.length,2);assert.ok(arrivals.every(a=>a.line==='301'&&a.eta>=0));assert.ok(arrivals[0].eta<=arrivals[1].eta);
  assert.deepEqual(t.arrivals(cityBusRoute(1,1).stops[0]),[]);
});
test('city buses avoid player spawn and integrate into shared traffic snapshots',()=>{
  const t=new Traffic(),stop=cityBusRoute(0,1).stops[0];
  const player={progress:stop.progress,offset:roadOffset(stop.x,stop.progress),speed:0,garagePlayer:{x:stop.x,progress:stop.progress,y:1.83}};
  for(let i=0;i<20;i++)t.step(player);
  const buses=t.cityTransit.vehicles;assert.equal(buses.length,3);assert.ok(buses.every(v=>Math.hypot(trafficPose(v,0).x-stop.x,v.progress-stop.progress)>40));
  const bus=buses[0];assert.ok(t.allVehicles().some(v=>v.id===bus.id));assert.ok(t.sampleScene(stop.progress).some(v=>v.id===bus.id));
  t.reportContact(bus.id);t.step(player);assert.ok(t.cityTransit.vehicles.find(v=>v.id===bus.id)?.braking);
  t.step({progress:stop.progress+2000,offset:0,speed:0});assert.equal(t.cityTransit.vehicles.length,0);
});
