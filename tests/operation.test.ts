import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeEngineRpm, REVERSE_SPEED, STOPPED_SPEED, VehicleOperation } from '../src/core/operation.ts';

test('new car is ready to drive, empty car has no engine torque', () => {
  const car = new VehicleOperation();
  assert.deepEqual(car.telemetry, { selector: 'D', running: true, parkingBrake: false });
  assert.ok(car.force(0, 1, 1) > 0);
  assert.equal(new VehicleOperation(false).force(0, 1, 1), 0);
});
test('direction changes and park require released accelerator and stationary vehicle', () => {
  const car = new VehicleOperation();
  assert.equal(car.select('R', 0, 1), 'accelerator');
  assert.equal(car.select('R', STOPPED_SPEED, 0), 'moving');
  assert.equal(car.select('P', 10, 0), 'moving');
  assert.equal(car.telemetry.selector, 'D');
  assert.equal(car.select('R', 0, 0), 'ok');
  assert.equal(car.select('D', -4, 0), 'moving');
  assert.equal(car.telemetry.selector, 'R');
});
test('neutral can be selected while moving, without drive torque', () => {
  const car = new VehicleOperation();
  assert.equal(car.select('N', 20, 0), 'ok');
  assert.equal(car.force(20, 1, 1), 0);
  assert.equal(car.brake(.25), .25);
  assert.ok(!car.coupled);
});
test('reverse force is negative, limited and fades at the configured speed', () => {
  const car = new VehicleOperation(); car.select('R', 0, 0);
  assert.ok(car.force(0, 1, 1) < 0);
  assert.ok(Math.abs(car.force(-REVERSE_SPEED + .1, 1, 1)) < Math.abs(car.force(0, 1, 1)));
  assert.equal(Math.abs(car.force(-REVERSE_SPEED, 1, 1)), 0);
  assert.equal(Math.abs(car.force(-REVERSE_SPEED - 2, 1, 1)), 0);
});
test('park and parking brake suppress propulsion and apply braking', () => {
  const car = new VehicleOperation(); car.select('P', 0, 0);
  assert.equal(car.force(0, 1, 1), 0); assert.equal(car.brake(0), 1);
  car.select('D', 0, 0); assert.equal(car.toggleParkingBrake(2, 1), 'moving');
  assert.equal(car.toggleParkingBrake(0, 0), 'ok');
  assert.equal(car.force(0, 1, 1), 0); assert.equal(car.brake(0), 1);
  assert.equal(car.toggleParkingBrake(0, 0), 'brake');
  assert.equal(car.toggleParkingBrake(0, 1), 'ok');
  assert.ok(car.force(0, 1, 1) > 0);
});
test('ignition requires stopped vehicle in P/N and brake; no start without fuel', () => {
  const car = new VehicleOperation();
  assert.equal(car.toggleIgnition(0, 1, true), 'park-neutral');
  car.select('P', 0, 0);
  assert.equal(car.toggleIgnition(3, 1, true), 'moving');
  assert.equal(car.toggleIgnition(0, 0, true), 'brake');
  assert.equal(car.toggleIgnition(0, 1, true), 'ok');
  assert.equal(car.telemetry.running, false);
  assert.equal(car.toggleIgnition(0, 1, false), 'empty');
  assert.equal(car.toggleIgnition(0, 1, true), 'ok');
  assert.equal(car.telemetry.running, true);
});
test('fuel exhaustion shuts down engine but preserves selector and brake', () => {
  const car = new VehicleOperation(); car.select('R', 0, 0); car.toggleParkingBrake(0, 0);
  car.exhaustFuel(); assert.deepEqual(car.telemetry, { selector: 'R', running: false, parkingBrake: true });
  car.restoreFuel(); assert.deepEqual(car.telemetry, { selector: 'R', running: true, parkingBrake: true });
});
test('free revs stay within idle and neutral rev limit', () => {
  assert.equal(freeEngineRpm(0), 850); assert.equal(freeEngineRpm(1), 4500);
  assert.equal(freeEngineRpm(-1), 850); assert.equal(freeEngineRpm(2), 4500);
});

test('one-tap selection works for every gear at rest without a brake input', () => {
  const car = new VehicleOperation();
  for (const gear of ['N', 'P', 'R', 'D'] as const) {
    assert.equal(car.select(gear, 0, 0), 'ok');
    assert.equal(car.telemetry.selector, gear);
  }
});
test('all selector transitions reject held accelerator; neutral is available while coasting', () => {
  const car = new VehicleOperation();
  for (const gear of ['N', 'P', 'R'] as const) {
    assert.equal(car.select(gear, 0, 1), 'accelerator');
    assert.equal(car.telemetry.selector, 'D');
  }
  assert.equal(car.select('N', 20, 0), 'ok');
  for (const gear of ['P', 'R', 'D'] as const) assert.equal(car.select(gear, 20, 0), 'moving');
  assert.equal(car.telemetry.selector, 'N');
  assert.equal(car.select('D', 0, 1), 'accelerator');
  assert.equal(car.select('D', 0, 0), 'ok');
});
