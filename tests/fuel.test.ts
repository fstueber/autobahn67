import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASSISTANCE_FUEL, FuelTank, fuelFlow, LOW_FUEL, STARTING_FUEL, TANK_CAPACITY } from '../src/core/fuel.ts';
import { driveForce, resistanceForce, STEP } from '../src/core/driving.ts';
const idle = { speed: 0, wheelForce: 0, rpm: 850, throttle: 0 };
const close = (a: number, b: number, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);

test('tank starts partially full, with a finite seeded range estimate', () => {
  const f = new FuelTank().telemetry;
  assert.equal(f.litres, STARTING_FUEL); assert.equal(f.capacity, TANK_CAPACITY);
  close(f.fraction, .24); close(f.rangeKm, 150); assert.equal(f.low, false); assert.equal(f.empty, false);
});
test('idling burns fuel over simulation time even without movement', () => {
  const tank = new FuelTank();
  for (let i = 0; i < 60 * 60; i++) { tank.burn(idle, STEP); tank.recordDistance(0); }
  close(tank.telemetry.litres, STARTING_FUEL - .7 / 60);
  close(tank.telemetry.flow, .7);
  assert.ok(tank.telemetry.rangeKm < 150);
});
test('load and delivered power increase flow; closed-throttle overrun cuts fuel', () => {
  const cruise = { speed: 100 / 3.6, wheelForce: 500, rpm: 2200, throttle: .2 };
  assert.ok(fuelFlow(cruise) > fuelFlow(idle));
  assert.ok(fuelFlow({ ...cruise, wheelForce: 1800, throttle: .9 }) > fuelFlow(cruise));
  assert.equal(fuelFlow({ ...cruise, throttle: 0, wheelForce: 0 }), 0);
  assert.equal(fuelFlow({ ...cruise, rpm: 0 }), 0);
});
test('steady motorway speeds produce plausible calibrated consumption', () => {
  for (const kmh of [90, 120, 160]) {
    const speed = kmh / 3.6, force = resistanceForce(speed, false, false);
    const throttle = force / (2 * driveForce(speed, 6, 1));
    const flow = fuelFlow({ speed, wheelForce: force, rpm: 2500, throttle });
    const per100 = flow / kmh * 100;
    assert.ok(per100 > 4 && per100 < 18, `${kmh} km/h: ${per100} L/100km`);
  }
});
test('empty tank clamps to zero and scales the final partial tick', () => {
  const requested = fuelFlow(idle) * STEP / 3600;
  const tank = new FuelTank(requested / 2);
  close(tank.burn(idle, STEP), .5); assert.equal(tank.telemetry.litres, 0);
  assert.equal(tank.telemetry.empty, true); assert.equal(tank.telemetry.rangeKm, 0);
  assert.equal(tank.burn(idle, STEP), 0); assert.equal(tank.telemetry.flow, 0);
});
test('reserve warning threshold and refuelling respect capacity', () => {
  const tank = new FuelTank(LOW_FUEL + .001);
  assert.equal(tank.telemetry.low, false); tank.burn(idle, 60); assert.equal(tank.telemetry.low, true);
  const empty = new FuelTank(0); assert.equal(empty.refuel(ASSISTANCE_FUEL), 5); assert.equal(empty.telemetry.empty, false);
  assert.equal(empty.refuel(100), 45); assert.equal(empty.telemetry.litres, TANK_CAPACITY);
  assert.equal(empty.refuel(-2), 0);
});
test('range adapts to actual driving, not real time or recovery', () => {
  const tank = new FuelTank(); const before = tank.telemetry;
  assert.deepEqual(tank.telemetry, before);
  for (let i = 0; i < 600; i++) { tank.burn({ speed: 30, wheelForce: 1500, rpm: 3000, throttle: .8 }, 1); tank.recordDistance(30); }
  const after = tank.telemetry;
  assert.ok(after.average > before.average); assert.ok(after.rangeKm < before.rangeKm);
  tank.clearFlow(); assert.equal(tank.telemetry.litres, after.litres); assert.equal(tank.telemetry.rangeKm, after.rangeKm);
  assert.equal(tank.telemetry.flow, 0);
});
test('invalid samples and durations cannot poison the fuel state', () => {
  const tank = new FuelTank(NaN);
  tank.burn(idle, Infinity); tank.burn(idle, -1); tank.recordDistance(NaN); tank.refuel(Infinity);
  assert.equal(tank.telemetry.litres, STARTING_FUEL);
  assert.equal(fuelFlow({ speed: NaN, wheelForce: Infinity, rpm: NaN, throttle: -1 }), 0);
  assert.ok(Object.entries(tank.telemetry).filter(([,v]) => typeof v === 'number').every(([,v]) => Number.isFinite(v)));
});
