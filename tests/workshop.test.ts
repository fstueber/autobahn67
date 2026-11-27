import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VehicleCondition, NORMAL_TEMPERATURE } from '../src/core/condition.ts';
import { serviceArea, repairBayAt, fuelBayAt } from '../src/core/service-area.ts';
import { WorkshopSession, workshopAccess } from '../src/core/workshop.ts';
import type { OperationTelemetry } from '../src/core/operation.ts';
const bay = serviceArea(0).repairBays[0];
const pose = { progress: bay.progress, x: bay.x, yaw: bay.yaw, upright: 1, speed: 0 };
const parked: OperationTelemetry = { selector: 'P', parkingBrake: false, running: false };
const damaged = () => { const c = new VehicleCondition(); c.impact(30); return c; };
const access = (c: VehicleCondition) => workshopAccess(pose, parked, c.telemetry);
const tick = (s: WorkshopSession, c: VehicleCondition, dt = .1) => s.step(dt, access(c), t => c.workshopStep(t) ? c.telemetry : undefined);

test('two unique repair bays at every station, disjoint from pumps', () => {
  for (let id=-20; id<=20; id++) {
    const a = serviceArea(id);
    assert.equal(a.repairBays.length, 2);
    assert.equal(new Set(a.repairBays.map(b=>b.id)).size, 2);
    for (const b of a.repairBays) {
      assert.equal(repairBayAt(b.progress,b.x)?.id,b.id);
      assert.equal(fuelBayAt(b.progress,b.x),undefined);
      // Sweep an upright car along the bay centreline through the open front.
      for(let z=0;z<=20;z+=.25) {
        const x = b.x + Math.sin(b.yaw)*z, progress=b.progress-Math.cos(b.yaw)*z;
        for (const wall of a.boxes.filter(v=>v.solid && v.y-v.height/2 < 1.5)) {
          const dx=x-wall.x, dz=wall.progress-progress;
          const lx=Math.cos(wall.yaw)*dx-Math.sin(wall.yaw)*dz;
          const lz=Math.sin(wall.yaw)*dx+Math.cos(wall.yaw)*dz;
          const delta=b.yaw-wall.yaw;
          const hx=.88*Math.abs(Math.cos(delta))+1.85*Math.abs(Math.sin(delta));
          const hz=1.85*Math.abs(Math.cos(delta))+.88*Math.abs(Math.sin(delta));
          assert.ok(Math.abs(lx)>wall.width/2+hx || Math.abs(lz)>wall.length/2+hz, `${b.id} blocked by ${wall.id}`);
        }
      }
    }
  }
});
test('workshop requires valid stationary upright pose and footprint', () => {
  const c=damaged();
  assert.equal(access(c).status,'ready');
  assert.equal(workshopAccess({...pose,yaw:pose.yaw+Math.PI},parked,c.telemetry).status,'ready');
  for(const [change,status] of [[{yaw:pose.yaw+Math.PI/2},'align'],[{upright:.5},'align'],[{speed:.2},'moving'],[{x:pose.x+100},'away'],[{yaw:NaN},'away']] as const)
    assert.equal(workshopAccess({...pose,...change},parked,c.telemetry).status,status);
});
test('service requires parking and engine off; healthy cool car needs no work', () => {
  const c=damaged();
  assert.equal(workshopAccess(pose,{...parked,selector:'N'},c.telemetry).status,'park');
  assert.equal(workshopAccess(pose,{...parked,selector:'N',parkingBrake:true},c.telemetry).status,'ready');
  assert.equal(workshopAccess(pose,{...parked,running:true},c.telemetry).status,'engine');
  assert.equal(access(new VehicleCondition()).status,'serviced');
});
test('incremental repair restores full condition and performance; no duplicate start', () => {
  const c=damaged(), s=new WorkshopSession(), before=c.telemetry.health;
  assert.ok(s.start(access(c),c.telemetry)); assert.equal(s.start(access(c),c.telemetry),false);
  tick(s,c); assert.equal(c.telemetry.health,before+1.25);
  for(let i=0;i<100;i++) tick(s,c);
  assert.equal(s.state.phase,'complete'); assert.equal(s.state.elapsed,s.state.duration);
  assert.equal(c.telemetry.health,100); assert.equal(c.telemetry.powerFactor,1); assert.equal(c.telemetry.gripFactor,1);
  assert.equal(s.start(access(c),c.telemetry),false);
});
test('cancelled service retains actual partial work and can be restarted', () => {
  const c=damaged(),s=new WorkshopSession(); assert.ok(s.start(access(c),c.telemetry)); tick(s,c); s.stop();
  const before=c.telemetry; tick(s,c); assert.deepEqual(c.telemetry,before); assert.equal(s.state.phase,'stopped');
  assert.ok(s.start(access(c),c.telemetry)); assert.equal(s.state.elapsed,0); s.reset(); assert.deepEqual(c.telemetry,before);
});
test('loss of interlock or bay identity stops before applying work', () => {
  for(const other of [{status:'engine',bay},{status:'ready',bay:serviceArea(0).repairBays[1]}] as const) {
    const c=damaged(),s=new WorkshopSession(); assert.ok(s.start(access(c),c.telemetry)); const before=c.telemetry;
    s.step(.1,other,()=>{throw Error('must not apply')}); assert.equal(s.state.phase,'stopped'); assert.deepEqual(c.telemetry,before);
  }
});
test('invalid or long frame durations never cause catch-up repair', () => {
  const c=damaged(),s=new WorkshopSession(),before=c.telemetry.health; assert.ok(s.start(access(c),c.telemetry));
  tick(s,c,NaN);tick(s,c,-1);assert.equal(c.telemetry.health,before);tick(s,c,300);assert.equal(c.telemetry.health,before+1.25);
});
test('workshop clears thermal shutdown only when fully repaired and cooled', () => {
  const c=new VehicleCondition(); c.impact(100); c.impact(20);
  c.step({running:true,speed:0,rpm:6600,throttle:1},1000); assert.equal(c.disabled,true);
  const s=new WorkshopSession(); assert.ok(s.start(access(c),c.telemetry));tick(s,c);assert.equal(c.disabled,true);
  for(let i=0;i<100;i++) tick(s,c);
  assert.equal(s.state.phase,'complete'); assert.equal(c.disabled,false); assert.equal(c.telemetry.temperature,NORMAL_TEMPERATURE); assert.equal(c.telemetry.health,100);
});
test('cold engine is never warmed and zero-condition car can be fully repaired', () => {
  const c=new VehicleCondition(); for(let i=0;i<3;i++)c.impact(100);
  c.step({running:false,speed:0,rpm:0,throttle:0},100); const temperature=c.telemetry.temperature;
  const s=new WorkshopSession();assert.ok(s.start(access(c),c.telemetry)); for(let i=0;i<80;i++)tick(s,c);
  assert.equal(s.state.phase,'complete');assert.equal(c.telemetry.health,100);assert.equal(c.telemetry.temperature,temperature);assert.equal(c.disabled,false);
});
