import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pumpAccess, RefuellingSession, PUMP_FLOW } from '../src/core/refuelling.ts';
import { serviceArea } from '../src/core/service-area.ts';
import { FuelTank } from '../src/core/fuel.ts';
import type { OperationTelemetry } from '../src/core/operation.ts';
const bay = serviceArea(0).bays[0];
const pose = { progress: bay.progress, x: bay.x, yaw: bay.yaw, upright: 1, speed: 0 };
const parked: OperationTelemetry = { selector: 'P', parkingBrake: false, running: false };
const access = (tank: FuelTank) => pumpAccess(pose, parked, tank.telemetry);
const tick = (session: RefuellingSession, tank: FuelTank, dt = .1) => session.step(dt, access(tank), n => tank.refuel(n));
test('pump requires a stationary upright vehicle aligned inside a designated bay', () => {
  const tank = new FuelTank();
  assert.equal(access(tank).status, 'ready');
  assert.equal(pumpAccess({...pose, yaw:pose.yaw+Math.PI}, parked, tank.telemetry).status, 'ready');
  assert.equal(pumpAccess({...pose, yaw:pose.yaw+Math.PI/2}, parked, tank.telemetry).status, 'align');
  assert.equal(pumpAccess({...pose, upright: .5}, parked, tank.telemetry).status, 'align');
  assert.equal(pumpAccess({...pose, speed: .2}, parked, tank.telemetry).status, 'moving');
  assert.equal(pumpAccess({...pose, x:pose.x+10}, parked, tank.telemetry).status, 'away');
  assert.equal(pumpAccess({...pose, yaw:NaN}, parked, tank.telemetry).status, 'away');
});
test('rotated footprint must fit even within heading tolerance', () => {
  const tank = new FuelTank();
  const offset = .85;
  const moved = {...pose, x:pose.x+Math.cos(bay.yaw)*offset, progress:pose.progress+Math.sin(bay.yaw)*offset, yaw:pose.yaw+.2};
  assert.equal(pumpAccess(moved, parked, tank.telemetry).status, 'align');
});
test('parking and ignition interlocks accept P or parking brake, not free neutral', () => {
  const tank = new FuelTank();
  assert.equal(pumpAccess(pose, {...parked,selector:'N'}, tank.telemetry).status, 'park');
  assert.equal(pumpAccess(pose, {...parked,selector:'N',parkingBrake:true}, tank.telemetry).status, 'ready');
  assert.equal(pumpAccess(pose, {...parked,running:true}, tank.telemetry).status, 'engine');
  assert.equal(access(new FuelTank(50)).status, 'full');
  assert.equal(access(new FuelTank(0)).status, 'ready');
});
test('metered delivery adds exactly the selected amount without affecting consumption history', () => {
  const tank = new FuelTank(12), s = new RefuellingSession(), average = tank.telemetry.average;
  assert.ok(s.start(access(tank), tank.telemetry, 5));
  assert.equal(s.start(access(tank), tank.telemetry, 10), false);
  for (let i=0;i<10;i++) tick(s,tank);
  assert.ok(Math.abs(s.state.delivered-PUMP_FLOW)<1e-9);
  for (let i=0;i<40;i++) tick(s,tank);
  assert.equal(s.state.phase,'complete'); assert.ok(Math.abs(tank.telemetry.litres-17)<1e-7);
  assert.equal(tank.telemetry.average, average);
});
test('fill and fixed amounts never exceed the remaining capacity', () => {
  for (const amount of ['full',20] as const) {
    const tank = new FuelTank(49.3), s = new RefuellingSession();
    assert.ok(s.start(access(tank),tank.telemetry,amount));
    for(let i=0;i<10;i++) tick(s,tank);
    assert.equal(s.state.phase,'complete'); assert.ok(Math.abs(tank.telemetry.litres-50)<1e-7);
    assert.equal(s.start(access(tank),tank.telemetry,'full'),false);
  }
});
test('cancellation preserves delivered fuel and permits a new transaction', () => {
  const tank = new FuelTank(12), s = new RefuellingSession();
  assert.ok(s.start(access(tank),tank.telemetry,10)); tick(s,tank); s.stop(); const before=tank.telemetry.litres;
  tick(s,tank); assert.equal(tank.telemetry.litres,before); assert.equal(s.state.phase,'stopped');
  assert.ok(s.start(access(tank),tank.telemetry,5)); assert.equal(s.state.delivered,0);
  s.reset(); assert.equal(s.state.phase,'idle'); assert.equal(tank.telemetry.litres,before);
});
test('loss of eligibility or bay identity stops delivery before adding petrol', () => {
  for (const other of [{status:'engine',bay}, {status:'ready',bay:serviceArea(0).bays[1]}] as const) {
    const tank=new FuelTank(12), s=new RefuellingSession(); assert.ok(s.start(access(tank),tank.telemetry,5));
    s.step(.1,other,n=>tank.refuel(n)); assert.equal(tank.telemetry.litres,12); assert.equal(s.state.phase,'stopped');
  }
});
test('long frame gaps do not cause catch-up deliveries and invalid time is ignored', () => {
  const tank=new FuelTank(12),s=new RefuellingSession(); assert.ok(s.start(access(tank),tank.telemetry,'full'));
  tick(s,tank,NaN); tick(s,tank,-1); assert.equal(tank.telemetry.litres,12);
  tick(s,tank,300); assert.ok(Math.abs(tank.telemetry.litres-12.2)<1e-9);
});
