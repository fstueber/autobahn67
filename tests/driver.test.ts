import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceDriver, driverAcceleration } from '../src/traffic/driver.ts';
import type { DriverProfile } from '../src/traffic/driver.ts';
const profile: DriverProfile = { desiredSpeed: 30, acceleration: 1.5, comfortableBraking: 2, headway: 1.6, minimumGap: 2, emergencyBraking: 7 };

test('IDM free-road acceleration approaches zero at target speed', () => {
  assert.equal(driverAcceleration(profile, 0), 1.5);
  assert.ok(driverAcceleration(profile, 15) > 0);
  assert.equal(driverAcceleration(profile, 30), 0);
  assert.ok(driverAcceleration(profile, 35) < 0);
});
test('IDM brakes harder for closer and slower leaders', () => {
  const v = 25;
  assert.ok(driverAcceleration(profile, v, { gap: 20, speed: 20 }) < driverAcceleration(profile, v, { gap: 100, speed: 20 }));
  assert.ok(driverAcceleration(profile, v, { gap: 60, speed: 10 }) < driverAcceleration(profile, v, { gap: 60, speed: 30 }));
});
test('IDM emergency deceleration is bounded even with zero or negative gaps', () => {
  for (const gap of [0, -5, .01]) assert.equal(driverAcceleration(profile, 30, { gap, speed: 0 }), -7);
});
test('IDM stopped follower waits at minimum gap then accelerates as leader leaves', () => {
  assert.equal(driverAcceleration(profile, 0, { gap: 2, speed: 0 }), 0);
  assert.ok(driverAcceleration(profile, 0, { gap: 10, speed: 5 }) > 0);
});
test('integration never reverses and only moves until stopped', () => {
  assert.deepEqual(advanceDriver(0, -7, 1), { speed: 0, distance: 0 });
  assert.deepEqual(advanceDriver(2, -4, 1), { speed: 0, distance: .5 });
  assert.deepEqual(advanceDriver(2, 2, 1), { speed: 4, distance: 3 });
});
