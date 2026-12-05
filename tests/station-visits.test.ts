import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StationTraffic, MAX_STATION_TRAFFIC } from '../src/traffic/station-traffic.ts';
import { visitDestinations, visitRoute, visitPose } from '../src/traffic/station-visits.ts';
import { serviceArea } from '../src/core/service-area.ts';
import { junction, roadSurface, stationStart, stationDirection, stationProgress, stationWorldOffset } from '../src/core/road-network.ts';
import { roadX } from '../src/core/guardrails.ts';
import { roadOffset, STEP } from '../src/core/driving.ts';
import { VEHICLE_LENGTH, VEHICLE_WIDTH, trafficPose } from '../src/traffic/traffic.ts';
import { workshopAccess, WorkshopSession } from '../src/core/workshop.ts';
import { VehicleCondition } from '../src/core/condition.ts';

const start=junction(0).serviceStart,area=serviceArea(0),destinations=visitDestinations(area);
const player={progress:start+150,offset:0,speed:0};
const tick=(s:StationTraffic,seconds:number,p=player)=>{for(let i=0;i<seconds/STEP;i++) s.step(p,[],true);};
const parkedAt=(s:StationTraffic,bay:{x:number;progress:number})=>s.vehicles.find(v=>v.speed===0&&Math.abs(v.progress-bay.progress)<.001&&Math.abs(roadX(v.progress,v.offset)-bay.x)<.001);

test('shared parking geometry supports six cars and two full-sized trucks; one workshop remains free',()=>{
  for(let id=-5;id<=5;id++) {
    const a=serviceArea(id); assert.equal(a.carParking.length,6);assert.equal(a.truckParking.length,2);
    assert.equal(new Set([...a.carParking,...a.truckParking,...a.bays,...a.repairBays].map(b=>b.id)).size,16);
    for(const b of a.truckParking) {assert.ok(b.length>=VEHICLE_LENGTH.truck);assert.ok(b.width>=VEHICLE_WIDTH.truck);}
  }
  const s=new StationTraffic();tick(s,STEP);
  for(const d of destinations) {const v=parkedAt(s,d.bay);assert.ok(v);assert.equal(v.kind,d.vehicle);assert.equal(trafficPose(v,0).yaw,d.bay.yaw);}
  const availability=s.availability(player.progress)!;
  assert.equal(availability.parkingFree,4);assert.equal(availability.truckFree,1);assert.equal(availability.repairFree,1);
});

type Footprint={x:number;progress:number;yaw:number;width:number;length:number};
function overlaps(a:Footprint,b:Footprint):boolean {
  const axes=(t:number)=>[[Math.cos(t),-Math.sin(t)],[Math.sin(t),Math.cos(t)]];
  const dot=(u:number[],v:number[])=>u[0]*v[0]+u[1]*v[1];
  const aa=axes(a.yaw),bb=axes(b.yaw),delta=[b.x-a.x,a.progress-b.progress];
  return [...aa,...bb].every(u=>Math.abs(dot(delta,u))<a.width/2*Math.abs(dot(aa[0],u))+a.length/2*Math.abs(dot(aa[1],u))+b.width/2*Math.abs(dot(bb[0],u))+b.length/2*Math.abs(dot(bb[1],u)));
}
test('all assigned arrival and departure paths clear buildings, occupied bays and pavement edges on eleven road curves in both directions',()=>{
  for(let id=-5;id<=5.5;id+=.5) {
    const a=serviceArea(id),s=stationStart(id),visits=visitDestinations(a);
    for(const v of visits) for(const leaving of [false,true]) {
      const obstacles:Footprint[]=[...a.boxes.filter(b=>b.solid&&b.y-b.height/2<(v.vehicle==='truck'?3:1.3)),
        ...visits.filter(o=>o.bay.id!==v.bay.id).map(o=>({...o.bay,width:VEHICLE_WIDTH[o.vehicle],length:VEHICLE_LENGTH[o.vehicle]})),
        ...a.bays.map(b=>({...b,width:1.9,length:4.65})),{x:roadX(stationProgress(id,112),stationWorldOffset(id,35)),progress:stationProgress(id,112),yaw:stationDirection(id)===1?0:Math.PI,width:1.9,length:4.65}];
      const route=visitRoute(s,v,leaving);
      assert.ok(route.every((p,i)=>i===0||p.distance>route[i-1].distance));
      for(const p of route) {
        const f={x:roadX(p.progress,p.offset),progress:p.progress,yaw:p.yaw,width:VEHICLE_WIDTH[v.vehicle],length:VEHICLE_LENGTH[v.vehicle]};
        for(const b of obstacles) assert.ok(!overlaps(f,b),`${id} ${v.kind} ${leaving} ${p.progress-s}`);
        for(const dx of [-f.width/2,f.width/2])for(const dz of [-f.length/2,f.length/2]) {
          const x=f.x+Math.cos(p.yaw)*dx+Math.sin(p.yaw)*dz,pr=p.progress+Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz;
          assert.notEqual(roadSurface(pr,roadOffset(x,pr)),'grass',`${id} ${v.kind} ${leaving} ${p.progress-s}`);
        }
      }
      const bayPose=leaving?route[0]:route.at(-1)!;
      assert.ok(Math.abs(bayPose.progress-v.bay.progress)<1e-6);assert.ok(Math.abs(bayPose.offset-roadOffset(v.bay.x,v.bay.progress))<1e-6);
      assert.ok(Math.abs(Math.sin(bayPose.yaw-v.bay.yaw))<1e-6);
    }
  }
});

test('parking and workshop visitors reverse out without a heading flip; trucks leave forward',()=>{
  for(const v of destinations) {
    const route=visitRoute(start,v,true);assert.equal(route[0].reverse,v.kind!=='truck');
    assert.equal(route.at(-1)!.reverse,false);assert.equal(route.at(-1)!.progress,start+224);
    if(v.kind==='truck') assert.ok(route.every(p=>!p.reverse));
    else {
      const turn=route.findIndex(p=>!p.reverse);assert.ok(turn>0);
      assert.ok(Math.abs(route[turn].yaw-route[turn-1].yaw)<.1);
      assert.ok(route[turn].progress<route[0].progress);assert.equal(visitPose(route,route[turn].distance).reverse,false);
    }
  }
});

test('all facility visitor types depart, merge and are replenished without exceeding the fleet budget',()=>{
  const s=new StationTraffic();tick(s,STEP);
  const initial=new Map(destinations.map(d=>[d.bay.id,parkedAt(s,d.bay)!.id]));
  const merged=new Set<string>(),replaced=new Set<string>();
  for(let i=0;i<1200/STEP;i++) {
    for(const v of s.step(player,[],true)){assert.ok(!merged.has(v.id));merged.add(v.id);assert.equal(v.poseYaw,undefined);}
    if(i%60!==0)continue;
    assert.ok(s.vehicles.length<=MAX_STATION_TRAFFIC);
    assert.equal(new Set(s.vehicles.map(v=>v.id)).size,s.vehicles.length);
    for(const d of destinations){const v=parkedAt(s,d.bay);if(v&&v.id!==initial.get(d.bay.id))replaced.add(d.bay.id);}
  }
  for(const id of initial.values())assert.ok(merged.has(id),`not merged: ${id}`);
  assert.equal(replaced.size,destinations.length);
});

test('a player already in a parking or repair bay is not overlapped by initial visitors',()=>{
  for(const d of destinations) {
    const s=new StationTraffic(),p={progress:d.bay.progress,offset:roadOffset(d.bay.x,d.bay.progress),speed:0};
    tick(s,STEP,p);assert.equal(s.occupied(d.bay),false);
    tick(s,60,p);assert.equal(s.occupied(d.bay),false);
  }
});

test('workshop occupancy denies repair and interrupts an active transaction',()=>{
  const s=new StationTraffic();tick(s,STEP);const bay=area.repairBays[0];
  const c=new VehicleCondition();c.impact(30);
  const pose={progress:bay.progress,x:bay.x,yaw:bay.yaw,speed:0,upright:1};
  const op={selector:'P',parkingBrake:false,running:false} as const;
  const busy=workshopAccess(pose,op,c.telemetry,b=>s.occupied(b));
  const free=workshopAccess(pose,op,c.telemetry);const session=new WorkshopSession();
  assert.equal(busy.status,'occupied');assert.equal(session.start(busy,c.telemetry),false);
  assert.equal(session.start(free,c.telemetry),true);const health=c.telemetry.health;
  session.step(.1,busy,t=>c.workshopStep(t)?c.telemetry:undefined);assert.equal(session.state.phase,'stopped');assert.equal(c.telemetry.health,health);
});
