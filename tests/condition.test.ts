import test from 'node:test';
import assert from 'node:assert/strict';
import { VehicleCondition, impactDamage, NORMAL_TEMPERATURE } from '../src/core/condition.ts';
const idle = { running: true, speed: 0, rpm: 850, throttle: 0 };
const load = { running: true, speed: 0, rpm: 6600, throttle: 1 };

test('new journey starts healthy and warm with full power and grip', () => {
  const t = new VehicleCondition().telemetry;
  assert.equal(t.health, 100); assert.equal(t.temperature, NORMAL_TEMPERATURE);
  assert.equal(t.powerFactor, 1); assert.equal(t.gripFactor, 1); assert.equal(t.repairAvailable, false);
});
test('impact damage uses delta-v, ignores small or invalid impulses, and caps severe impacts', () => {
  assert.equal(impactDamage(0), 0); assert.equal(impactDamage(1), 0); assert.equal(impactDamage(NaN), 0);
  assert.ok(impactDamage(12) > impactDamage(3)); assert.equal(impactDamage(100), 45);
});
test('condition persists during ordinary ticks and reduces torque and grip', () => {
  const c = new VehicleCondition(); c.impact(30); const before = c.telemetry;
  c.step(idle, 100); assert.equal(c.telemetry.health, before.health);
  assert.ok(before.powerFactor < 1 && before.gripFactor < 1); assert.ok(before.damaged);
});
test('stationary contacts do not cause continuous damage', () => {
  const c = new VehicleCondition(); for (let i = 0; i < 600; i++) c.impact(.1);
  assert.equal(c.telemetry.health, 100);
});
test('damage cannot become negative and a broken engine has no power', () => {
  const c = new VehicleCondition(); for (let i = 0; i < 8; i++) c.impact(100);
  assert.equal(c.telemetry.health, 0); assert.equal(c.telemetry.powerFactor, 0); assert.equal(c.disabled, true);
});
test('normal motorway airflow prevents overheating', () => {
  const c = new VehicleCondition(); for (let i = 0; i < 600; i++) c.step({ ...load, speed: 33 }, 1);
  assert.ok(c.telemetry.temperature < 110); assert.equal(c.disabled, false);
});
test('damaged engine overheats under sustained load, derates and latches shutdown', () => {
  const c = new VehicleCondition(); c.impact(100); c.impact(20);
  const initial = c.telemetry.powerFactor;
  c.step(load, 100); assert.ok(c.telemetry.hot); assert.ok(c.telemetry.powerFactor < initial);
  for (let i = 0; i < 500 && !c.disabled; i++) c.step(load, 1);
  assert.equal(c.disabled, true); c.step({ ...idle, running: false }, 600);
  assert.ok(c.telemetry.temperature < 85); assert.equal(c.disabled, true);
});
test('engine-off cooling and invalid timestep handling', () => {
  const c = new VehicleCondition(); const before = c.telemetry;
  c.step(load, NaN); c.step(load, -1); assert.deepEqual(c.telemetry, before);
  c.step({ ...idle, running: false }, 100); assert.ok(c.telemetry.temperature < before.temperature);
});
test('emergency repair restores at least 75 percent and clears thermal shutdown without warming a cold engine', () => {
  const c = new VehicleCondition(); assert.equal(c.repair(), false);
  for (let i = 0; i < 3; i++) c.impact(100);
  c.step({ ...idle, running: false }, 100); const temperature = c.telemetry.temperature;
  assert.equal(c.repair(), true); assert.equal(c.telemetry.health, 75); assert.equal(c.telemetry.temperature, temperature);
  assert.equal(c.disabled, false); assert.equal(c.repair(), false);
});
test('thermal evolution is independent of fixed step subdivision at constant inputs', () => {
  const a = new VehicleCondition(), b = new VehicleCondition(); a.step(load, 30);
  for (let i = 0; i < 1800; i++) b.step(load, 1/60);
  assert.ok(Math.abs(a.telemetry.temperature - b.telemetry.temperature) < 1e-9);
});


test('cooling service preserves healthy bodywork when only temperature is high', () => {
  const c = new VehicleCondition(); c.step(load, 600);
  assert.ok(c.telemetry.hot); assert.equal(c.telemetry.health, 100);
  assert.equal(c.repair(), true); assert.equal(c.telemetry.health, 100);
  assert.equal(c.telemetry.temperature, NORMAL_TEMPERATURE); assert.equal(c.telemetry.hot, false);
});
