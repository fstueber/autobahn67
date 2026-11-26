import { test } from 'node:test';
import assert from 'node:assert/strict';
import { automaticGear, brakeImpulse, driveForce, engineRpm, isOffroad, MAX_LATERAL_ACCELERATION, MAX_SPEED, normalizeControls, resistanceForce, ROAD_HALF, roadCenter, roadCurvature, roadOffset, roadSlope, smoothSteering, STEP, steeringAngle, VEHICLE_MASS, WHEELBASE } from '../src/core/driving.ts';

test('road derivative is continuous and consistent with centreline', () => {
  for (let s = -1600; s < 1600; s += 13) {
    const numeric = (roadCenter(s + .001) - roadCenter(s - .001)) / .002;
    assert.ok(Math.abs(numeric - roadSlope(s)) < 1e-7);
    assert.ok(Math.abs(roadSlope(s)) < .42);
  }
});
test('road offset is measured perpendicular to the centreline approximation', () => {
  for (const s of [0, 100, 160, 320, 2048]) {
    assert.equal(roadOffset(roadCenter(s), s), 0);
    const x = roadCenter(s) + 3.75 * Math.hypot(1, roadSlope(s));
    assert.ok(Math.abs(roadOffset(x, s) - 3.75) < 1e-10);
  }
});
test('steering is continuous, symmetric, clamped and speed-sensitive', () => {
  assert.equal(steeringAngle(0, 30), 0);
  assert.equal(steeringAngle(-1, 20), -steeringAngle(1, 20));
  assert.equal(steeringAngle(2, 20), steeringAngle(1, 20));
  assert.ok(steeringAngle(.5, 0) > steeringAngle(.5, 30));
  assert.ok(steeringAngle(1, 50) < .03);
});
test('automatic gearbox shifts up, down and maintains bounds', () => {
  assert.equal(automaticGear(0, 1, 0), 1);
  assert.equal(automaticGear(20, 1, 1), 2);
  assert.equal(automaticGear(0, 4, 0), 3);
  assert.equal(automaticGear(100, 6, 1), 6);
  assert.equal(automaticGear(10, 2, 1), 2);
});
test('RPM is bounded and increases with road speed in a fixed gear', () => {
  assert.equal(engineRpm(0, 1, 0), 850);
  assert.ok(engineRpm(15, 2, 1) > engineRpm(10, 2, 1));
  assert.equal(engineRpm(200, 1, 1), 6600);
});
test('drive force responds to throttle and tapers near maximum speed', () => {
  assert.equal(driveForce(10, 1, 0), 0);
  assert.ok(driveForce(10, 1, 1) > driveForce(10, 1, .5));
  assert.ok(driveForce(10, 1, 1) > driveForce(MAX_SPEED - 1, 1, 1));
  assert.equal(driveForce(MAX_SPEED, 1, 1), 0);
});

test('road curvature stays below the steering design limit at 190 km/h', () => {
  for (let s = -10000; s <= 10000; s += 5) {
    assert.ok(Math.abs(roadCurvature(s)) * MAX_SPEED ** 2 < MAX_LATERAL_ACCELERATION);
  }
});
test('high speed steering respects the lateral acceleration design limit', () => {
  for (const speed of [0, 5, 10, 20, 30, 40, MAX_SPEED]) {
    const lateral = speed ** 2 * Math.tan(steeringAngle(1, speed)) / WHEELBASE;
    assert.ok(lateral <= MAX_LATERAL_ACCELERATION + 1e-9);
  }
  assert.ok(Math.abs(steeringAngle(0.1, 30)) < Math.abs(steeringAngle(1, 30)) * 0.1);
});
test('steering converges without overshoot and centres smoothly', () => {
  let steer = 0;
  for (let i = 0; i < 60; i++) steer = smoothSteering(steer, 1, STEP);
  assert.ok(steer > .999 && steer <= 1);
  for (let i = 0; i < 60; i++) steer = smoothSteering(steer, 0, STEP);
  assert.ok(steer >= 0 && steer < .001);
});
test('brake and throttle are mutually exclusive; invalid input is neutralized', () => {
  assert.deepEqual(normalizeControls({ steer: 2, throttle: 1, brake: .5 }), { steer: 1, throttle: 0, brake: .5 });
  assert.deepEqual(normalizeControls({ steer: NaN, throttle: Infinity, brake: -1 }), { steer: 0, throttle: 0, brake: 0 });
});
test('brake impulses preserve a 60/40 bias and scale by timestep', () => {
  const front = brakeImpulse(1, true), rear = brakeImpulse(1, false);
  assert.ok(Math.abs(front / rear - 1.5) < 1e-10);
  assert.ok(Math.abs((front + rear) * 2 / STEP / VEHICLE_MASS - 7.5) < 1e-10);
  assert.equal(brakeImpulse(0, true), 0);
  assert.equal(brakeImpulse(.5, true), front / 2);
  assert.equal(brakeImpulse(1, true, STEP / 2), front / 2);
});
test('rolling resistance and drag increase with speed and on grass', () => {
  assert.equal(resistanceForce(0, false, false), 0);
  assert.ok(resistanceForce(40, false, false) > resistanceForce(20, false, false));
  assert.ok(resistanceForce(20, true, false) > resistanceForce(20, false, false));
  assert.ok(resistanceForce(20, false, true) > resistanceForce(20, false, false));
});
test('the paved hard shoulder is driveable and the median is not', () => {
  assert.equal(isOffroad(ROAD_HALF + 2.5), false);
  assert.equal(isOffroad(-ROAD_HALF - .9), false);
  assert.equal(isOffroad(ROAD_HALF + 3.1), true);
  assert.equal(isOffroad(-ROAD_HALF - 1.1), true);
});
test('power ceiling and maximum force hold across all gears', () => {
  for (let gear = 1; gear <= 6; gear++) for (let speed = 1; speed <= MAX_SPEED; speed++) {
    const force = driveForce(speed, gear, 1);
    assert.ok(force >= 0 && force <= 3500);
    assert.ok(2 * force * speed <= 125000 + 1e-6);
  }
});
