import test from 'node:test';
import assert from 'node:assert/strict';
import { CruiseControl } from '../src/core/cruise.ts';
import { VehicleCondition } from '../src/core/condition.ts';
import { FuelTank } from '../src/core/fuel.ts';
import { Traffic } from '../src/traffic/traffic.ts';
import { cruiseLeader } from '../src/traffic/cruise-leader.ts';
import { driveForce, resistanceForce, VEHICLE_MASS, STEP } from '../src/core/driving.ts';
import type { Telemetry } from '../src/core/driving.ts';
const neutral = { steer: .3, throttle: 0, brake: 0 };
const telemetry = (speed = 100): Telemetry => ({ speed, rpm: 2500, gear: 4, distance: 0, steer: 0, offroad: false, fuel: new FuelTank().telemetry, condition: new VehicleCondition().telemetry, operation: { selector: 'D', running: true, parkingBrake: false } });
function active(adaptive = false) { const c = new CruiseControl(); if (adaptive) c.command('mode', telemetry(), 0); assert.equal(c.command('set', telemetry(), 0), ''); return c; }

test('set/resume require valid vehicle state, minimum speed and released brake', () => {
  const c = new CruiseControl();
  assert.notEqual(c.command('set', telemetry(0), 0), '');
  assert.notEqual(c.command('set', telemetry(), 1), '');
  assert.notEqual(c.command('set', telemetry(), 0, false), '');
  const t = telemetry(); t.operation.selector = 'R'; assert.notEqual(c.command('set', t, 0), '');
  assert.equal(c.command('set', telemetry(), 0), ''); c.cancel();
  assert.equal(c.state.target, 100); assert.equal(c.state.active, false);
  assert.equal(c.command('resume', telemetry(), 0), ''); assert.equal(c.state.active, true);
});
test('target adjustment clamps to range; mode change clears target and disarms', () => {
  const c = active(); for (let i = 0; i < 50; i++) c.command('plus', telemetry(), 0);
  assert.equal(c.state.target, 190); for (let i = 0; i < 50; i++) c.command('minus', telemetry(), 0);
  assert.equal(c.state.target, 30); c.command('mode', telemetry(), 0);
  assert.equal(c.state.mode, 'adaptive'); assert.equal(c.state.active, false); assert.equal(c.state.target, null);
});
test('cruise accelerates below target, brakes above, and preserves steering', () => {
  const c = active(); const below = c.apply(neutral, telemetry(80), true);
  assert.ok(below.throttle > 0 && below.brake === 0); assert.equal(below.steer, .3);
  const above = c.apply(neutral, telemetry(115), true); assert.equal(above.throttle, 0); assert.ok(above.brake > 0 && above.brake <= .6);
});
test('manual gas overrides cruise and manual brake cancels it without throttle', () => {
  const c = active(); assert.equal(c.apply({ ...neutral, throttle: .8 }, telemetry(), true).throttle, .8); assert.equal(c.state.override, true);
  assert.equal(c.apply({ ...neutral, brake: .2, throttle: 1 }, telemetry(), true).throttle, 0); assert.equal(c.state.active, false);
  assert.deepEqual(c.apply(neutral, telemetry(), true), neutral);
});
test('limiter works at rest, limits throttle without braking, and survives pedal braking', () => {
  const c = active(); c.command('mode', telemetry(), 0); c.command('mode', telemetry(), 0);
  assert.equal(c.command('set', telemetry(0), 0), ''); assert.equal(c.state.target, 30);
  const gas = { ...neutral, throttle: 1 };
  assert.equal(c.apply(gas, telemetry(20), true).throttle, 1);
  const fast = c.apply(gas, telemetry(35), true); assert.equal(fast.throttle, 0); assert.equal(fast.brake, 0);
  assert.equal(c.apply({ ...gas, brake: .8 }, telemetry(30), true).brake, .8); assert.equal(c.state.active, true);
});
test('adaptive cruise brakes behind slower traffic and ignores distant fast traffic', () => {
  const c = active(true); const close = c.apply(neutral, telemetry(), true, { gap: 20, speed: 15 });
  assert.ok(close.brake > 0); assert.equal(c.state.following, true);
  const clear = c.apply(neutral, telemetry(80), true, { gap: 170, speed: 40 });
  assert.ok(clear.throttle > 0); assert.equal(c.state.following, false);
});
test('adaptive stop hold cannot restart automatically; resume or gas explicitly releases it', () => {
  const c = active(true); const stopped = telemetry(0);
  assert.ok(c.apply(neutral, stopped, true, { gap: 3, speed: 0 }).brake > 0); assert.equal(c.state.holding, true);
  assert.ok(c.apply(neutral, stopped, true).brake > 0);
  assert.notEqual(c.command('set', stopped, 0), ''); assert.equal(c.command('resume', stopped, 0), '');
  assert.ok(c.apply(neutral, stopped, true).throttle > 0);
  c.apply(neutral, stopped, true, { gap: 3, speed: 0 });
  assert.equal(c.apply({ ...neutral, throttle: 1 }, stopped, true).throttle, 1); assert.equal(c.state.active, false);
});
test('loss of eligibility cancels assistance including wrong heading, engine off, park and off-road', () => {
  for (const mutate of [(t: Telemetry) => { t.operation.running = false; }, (t: Telemetry) => { t.operation.parkingBrake = true; }, (t: Telemetry) => { t.operation.selector = 'N'; }, (t: Telemetry) => { t.offroad = true; }, (t: Telemetry) => { t.fuel = new FuelTank(0).telemetry; }]) {
    const c = active(); const t = telemetry(); mutate(t); assert.deepEqual(c.apply(neutral, t, true), neutral); assert.equal(c.state.active, false);
  }
  const c = active(); c.apply(neutral, telemetry(), false); assert.equal(c.state.active, false);
});
test('leader selection uses bumper gap and continuous lateral overlap, not adjacent or opposite lanes', () => {
  const prototype = new Traffic().activeVehicles()[0];
  const base = { ...prototype, kind: 'sedan' as const, direction: 1 as const, progress: 50, offset: 0, speed: 20 };
  const leader = cruiseLeader(0, 0, [{ ...base, progress: 10, offset: 3.75 }, { ...base, direction: -1, progress: 5 }, { ...base, progress: -5 }, { ...base, progress: 15, offset: 1.6, speed: 12 }, base]);
  assert.ok(leader); assert.equal(leader.speed, 12); assert.ok(leader.gap > 10 && leader.gap < 12);
  assert.equal(cruiseLeader(0, 0, [{ ...base, progress: 250 }]), undefined);
});
test('simplified longitudinal closed loop settles around the set speed', () => {
  const c = active(); let v = 70 / 3.6;
  for (let i = 0; i < 60 * 30; i++) {
    const input = c.apply(neutral, telemetry(v * 3.6), true);
    v = Math.max(0, v + STEP * ((2 * driveForce(v, 4, input.throttle) - resistanceForce(v, false, input.throttle === 0)) / VEHICLE_MASS - 7.5 * input.brake));
  }
  assert.ok(Math.abs(v * 3.6 - 100) < 1, `${v * 3.6} km/h`);
});


test('hot or disabled engine cancels assistance and cannot reactivate it', () => {
  for (const condition of [{ hot: true }, { disabled: true }]) {
    const c = active(); const t = telemetry(); Object.assign(t.condition, condition);
    assert.deepEqual(c.apply(neutral, t, true), neutral); assert.equal(c.state.active, false);
    assert.notEqual(c.command('resume', t, 0), '');
  }
});


test('adaptive cruise selects the leader ahead in the opposite motorway direction',()=>{
  const base={id:'reverse',kind:'sedan' as const,direction:-1 as const,lane:1,progress:0,offset:-15.75,speed:20,color:0,profile:{desiredSpeed:30,acceleration:1,comfortableBraking:2,headway:2,minimumGap:2,emergencyBraking:7},acceleration:0,braking:false};
  const leader=cruiseLeader(100,-15.75,[{...base,progress:70,speed:12},{...base,progress:110,speed:8},{...base,progress:85,direction:1}],-1);
  assert.equal(leader?.speed,12);
  assert.ok(leader!.gap>20&&leader!.gap<30);
});
