import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, LANE_WIDTH } from '../src/core/driving.ts';
import { busStop, lineStops } from '../src/core/transit.ts';
import { ruralRoute } from '../src/core/rural-road.ts';
import { TransitTraffic, MAX_TRANSIT_TRAFFIC, transitPose } from '../src/traffic/transit-traffic.ts';
import { Traffic, VEHICLE_LENGTH, VEHICLE_WIDTH } from '../src/traffic/traffic.ts';

const advance=(fleet:TransitTraffic,from:number,to:number)=>{
  for(let i=from+1;i<=to;i++)fleet.step(i*STEP,undefined,[]);
};
test('dispatch is staggered, bounded, and deferred in the visible area',()=>{
  const fleet=new TransitTraffic();fleet.step(STEP,{progress:1400,offset:LANE_WIDTH,speed:0},[]);
  assert.equal(fleet.runs.length,0);
  fleet.step(2*STEP,undefined,[]);assert.equal(fleet.runs.length,1);
  assert.equal(fleet.runs[0].service.line,'201');
  advance(fleet,2,120*60);assert.ok(fleet.runs.some(r=>r.service.line==='202'));
  assert.ok(fleet.runs.length<=MAX_TRANSIT_TRAFFIC);
  const ids=fleet.runs.flatMap(r=>r.service.people(transitPose(r.vehicle)).map(p=>p.id));
  assert.equal(new Set(ids).size,ids.length);
});
test('two scheduled services complete all stops with doors, riders and no missed stops',()=>{
  const fleet=new TransitTraffic();const completed=new Map<string,number>();const opened=new Set<string>();
  for(let i=1;i<=1250*60;i++){
    fleet.step(i*STEP,undefined,[]);
    assert.ok(fleet.runs.length<=MAX_TRANSIT_TRAFFIC);
    for(const run of fleet.runs){
      assert.equal(run.service.missed,0);
      if(run.service.held){assert.equal(run.vehicle.speed,0);opened.add(run.vehicle.id);}
      if(run.finished){assert.equal(run.service.riders.length,0);assert.ok(opened.has(run.vehicle.id));completed.set(run.service.line,run.service.transported);}
    }
  }
  assert.ok((completed.get('201')??0)>0);assert.ok((completed.get('202')??0)>0);
});
test('overlapping services advertise only actual pending arrivals; snapshots do not advance',()=>{
  const fleet=new TransitTraffic(),stop=lineStops(0)[1];assert.deepEqual(fleet.arrivals(stop),[]);
  advance(fleet,0,121*60);
  const arrivals=fleet.arrivals(stop);assert.deepEqual(new Set(arrivals.map(a=>a.line)),new Set(['201','202']));
  assert.deepEqual(fleet.arrivals(busStop(ruralRoute(1),-1)),[]);
  const before=fleet.vehicles;assert.deepEqual(fleet.arrivals(stop),arrivals);assert.deepEqual(fleet.vehicles,before);
});
test('AI buses use the shared scene and collision fleet, not the motorway stream budget',()=>{
  const t=new Traffic();t.step({progress:0,offset:0,speed:0});
  const bus=t.allVehicles().find(v=>v.kind==='bus');assert.ok(bus);assert.equal(VEHICLE_LENGTH.bus,12);assert.equal(VEHICLE_WIDTH.bus,2.55);
  assert.ok(t.sampleScene(bus.progress).some(v=>v.id===bus.id));assert.ok(!t.activeVehicles().some(v=>v.id===bus.id));
  t.reportContact(bus.id);assert.equal(t.transit.runs[0].yieldTime,2);
});
test('AI bus stops behind a stationary road user and resumes once the lane is clear',()=>{
  const fleet=new TransitTraffic();fleet.step(STEP,undefined,[]);
  const bus=fleet.runs[0].vehicle;
  const obstacle={...bus,id:'obstacle',kind:'sedan' as const,progress:bus.progress+35,speed:0};
  for(let i=2;i<=60*20;i++)fleet.step(i*STEP,undefined,[obstacle]);
  const stopped=fleet.runs[0].vehicle;
  assert.ok(stopped.progress<=obstacle.progress-6-VEHICLE_LENGTH.sedan/2);
  assert.ok(stopped.speed<.5);
  advance(fleet,60*20,60*30);assert.ok(fleet.runs[0].vehicle.progress>stopped.progress+10);
});
