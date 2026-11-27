import test from 'node:test';
import assert from 'node:assert/strict';
import { laneChangeMotion, laneChangeScore, laneChangeVelocity, INDICATOR_LEAD, LANE_CHANGE_DURATION } from '../src/traffic/lane-change.ts';
import { Traffic, laneOffset, occupiesLane, VEHICLE_LENGTH, MAX_TRAFFIC } from '../src/traffic/traffic.ts';
import type { TrafficVehicle } from '../src/traffic/traffic.ts';
import { STEP, LANE_WIDTH } from '../src/core/driving.ts';
const profile = { desiredSpeed: 40, acceleration: 1.5, comfortableBraking: 2, headway: 1.5, minimumGap: 2, emergencyBraking: 7 };

test('lane change signals before moving, then interpolates smoothly and ends with zero lateral velocity', () => {
  assert.deepEqual(laneChangeMotion(INDICATOR_LEAD), { fraction: 0, rate: 0 });
  assert.ok(Math.abs(laneChangeMotion(INDICATOR_LEAD + LANE_CHANGE_DURATION / 2).fraction - .5) < 1e-12);
  const end = laneChangeMotion(INDICATOR_LEAD + LANE_CHANGE_DURATION + STEP);
  assert.deepEqual(end, { fraction: 1, rate: 0 });
  assert.ok(laneChangeVelocity(1, 0, 1, 2) < 0);
  assert.ok(laneChangeVelocity(-1, 0, 1, 2) > 0);
});

test('a free passing lane is attractive behind slow traffic but unsafe front and rear gaps are rejected', () => {
  const slow = { gap: 40, speed: 15 };
  assert.ok(laneChangeScore(profile, 28, slow, undefined, undefined, Infinity, 0, false) > .12);
  assert.equal(laneChangeScore(profile, 28, slow, { gap: 10, speed: 28 }, undefined, Infinity, 0, false), -Infinity);
  assert.equal(laneChangeScore(profile, 28, slow, undefined, undefined, 40, 48, false), -Infinity);
  assert.ok(laneChangeScore(profile, 28, undefined, undefined, undefined, Infinity, 0, true) > .12);
});

test('lane change rejects unsafe braking for the destination lane follower', () => {
  const follower = { profile, speed: 30, newLeader: { gap: 28, speed: 30 } };
  assert.equal(laneChangeScore(profile, 30, { gap: 30, speed: 20 }, undefined, follower, 28, 30, false), -Infinity);
});

test('both carriageways change lanes, signal, return right, respect truck restrictions and maintain reserved bumper gaps', () => {
  const traffic = new Traffic();
  let previous = new Map<string, TrafficVehicle>();
  let left = 0, right = 0, completed = 0;
  const directions = new Set<number>();
  let blinkOff = false;
  for (let i = 0; i < 18000; i++) {
    traffic.step({ progress: 300, offset: LANE_WIDTH, speed: 0 });
    const cars = traffic.activeVehicles();
    assert.ok(cars.length <= MAX_TRAFFIC);
    for (const v of cars) {
      const old = previous.get(v.id);
      if (v.change) {
        assert.equal(Math.abs(v.change.target - v.lane), 1);
        assert.ok(v.change.target >= 0 && v.change.target <= (v.kind === 'truck' ? 1 : 2));
        assert.equal(v.indicator, v.change.target > v.lane ? -1 : 1);
        if (!old?.change) { if (v.indicator === -1) left++; else right++; directions.add(v.direction); }
        if (v.change.elapsed <= INDICATOR_LEAD) assert.equal(v.offset, laneOffset(v.direction, v.lane));
        if (!v.indicatorOn) blinkOff = true;
      } else {
        assert.equal(v.offset, laneOffset(v.direction, v.lane));
        if (old?.change) { completed++; assert.equal(v.lane, old.change.target); assert.ok((v.cooldown ?? 0) >= 4.9); }
      }
      if (old) assert.ok(Math.abs(v.offset - old.offset) < .04);
    }
    if (i % 10 === 0) for (const d of [1,-1]) for (const l of [0,1,2]) {
      const lane = cars.filter(v => v.direction === d && occupiesLane(v,l)).sort((a,b) => d*(b.progress-a.progress));
      for (let j=1;j<lane.length;j++) assert.ok(d*(lane[j-1].progress-lane[j].progress) - (VEHICLE_LENGTH[lane[j-1].kind]+VEHICLE_LENGTH[lane[j].kind])/2 >= lane[j].profile.minimumGap - 1e-8);
    }
    previous = new Map(cars.map(v => [v.id,v]));
  }
  assert.ok(left > 0 && right > 0 && completed > 0 && blinkOff);
  assert.deepEqual([...directions].sort(), [-1,1]);
});

test('contact slows the affected driver and recovery clears the local spawn area', () => {
  const traffic = new Traffic();
  const car = traffic.sample(0).find(v => v.progress > 50)!;
  traffic.reportContact(car.id);
  const slowed = traffic.activeVehicles().find(v => v.id === car.id)!;
  assert.equal(slowed.speed, car.speed * .8);
  traffic.step();
  const yielding = traffic.activeVehicles().find(v => v.id === car.id)!;
  assert.ok(yielding.braking && yielding.speed < slowed.speed);
  traffic.clearNear(car.progress);
  assert.ok(traffic.activeVehicles().every(v => Math.abs(v.progress-car.progress)>20));
});
