import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceBreakdown, BREAKDOWN_MIN_STOP, BREAKDOWN_FIRST, BREAKDOWN_INTERVAL } from '../src/traffic/breakdown.ts';
import { Traffic, MAX_TRAFFIC, VEHICLE_LENGTH, occupiesLane, laneOffset, trafficPose } from '../src/traffic/traffic.ts';
import { cruiseLeader } from '../src/traffic/cruise-leader.ts';
import { STEP } from '../src/core/driving.ts';

const player = { progress: 0, offset: laneOffset(1, 0), speed: 0 };
const target = (traffic: Traffic) => traffic.activeVehicles().find(v => v.direction === 1 && v.lane === 1 && v.progress > 60 && v.progress < 150)!;

test('breakdown timer counts stopped time, not braking or paused time', () => {
  const state = { remaining: 25, elapsed: 0 };
  assert.deepEqual(advanceBreakdown(state, 10, 1), { remaining: 25, elapsed: 1 });
  assert.equal(advanceBreakdown(state, 0, 0), state);
  assert.equal(advanceBreakdown(state, 0, NaN), state);
  assert.deepEqual(advanceBreakdown(state, 0, 1), { remaining: 24, elapsed: 1 });
  assert.equal(advanceBreakdown(state, 0, 25), undefined);
});

test('breakdowns reuse an existing vehicle, are exclusive and reject invalid requests', () => {
  const traffic = new Traffic(2026, false), v = target(traffic), count = traffic.activeCount;
  assert.ok(v);
  assert.equal(traffic.startBreakdown('missing'), false);
  assert.equal(traffic.startBreakdown(v.id, NaN), false);
  assert.ok(traffic.startBreakdown(v.id, 1));
  assert.equal(traffic.activeCount, count);
  assert.equal(traffic.activeVehicles().find(c => c.id === v.id)?.breakdown?.remaining, BREAKDOWN_MIN_STOP);
  assert.equal(traffic.startBreakdown(v.id), false);
  const before = traffic.activeVehicles();
  traffic.incidentAhead(0); traffic.sampleScene(0);
  assert.deepEqual(traffic.activeVehicles(), before);
});

test('fixed-lane breakdown forms a queue with safe bumper spacing and then clears', () => {
  const traffic = new Traffic(2026, false), v = target(traffic);
  assert.ok(traffic.startBreakdown(v.id));
  let stopped = false, flashing = false, dark = false, queued = false, emergency = false, cleared = false, accDetected = false;
  let stopPosition: number | undefined, stopTicks = 0;
  for (let i = 0; i < 60 * 65; i++) {
    traffic.step(player);
    const cars = traffic.activeVehicles(), car = cars.find(c => c.id === v.id);
    assert.ok(cars.length <= MAX_TRAFFIC);
    if (car?.breakdown) {
      flashing ||= !!car.hazardOn; dark ||= !car.hazardOn;
      assert.equal(car.change, undefined);
      assert.equal(car.offset, laneOffset(1, 1));
      assert.ok(Number.isFinite(trafficPose(car, 0).yaw));
      if (car.speed === 0) {
        stopped = true; stopTicks++; stopPosition ??= car.progress;
        assert.equal(car.progress, stopPosition);
        const leader = cruiseLeader(car.progress - 20, car.offset, [car]);
        accDetected ||= leader?.speed === 0;
      }
    } else if (stopped && car) { cleared ||= car.speed > 5 && !car.hazardOn; }
    const notice = traffic.incidentAhead(0);
    queued ||= (notice?.queued ?? 0) >= 1;
    const lane = cars.filter(c => c.direction === 1 && occupiesLane(c, 1)).sort((a,b) => b.progress-a.progress);
    emergency ||= lane.some(c => c.id !== v.id && c.braking && c.acceleration < -3);
    for (let j = 1; j < lane.length; j++) {
      const a = lane[j-1], b = lane[j];
      assert.ok(a.progress-b.progress-(VEHICLE_LENGTH[a.kind]+VEHICLE_LENGTH[b.kind])/2 >= b.profile.minimumGap-1e-7);
    }
  }
  assert.ok(stopped && flashing && dark && queued && emergency && cleared && accDetected, JSON.stringify({stopped,flashing,dark,queued,emergency,cleared,accDetected}));
  assert.ok(stopTicks >= BREAKDOWN_MIN_STOP / STEP - 2);
  assert.equal(traffic.incidentAhead(0), undefined);
});

test('lane-changing traffic can overtake a breakdown without changing the blocked vehicle pose', () => {
  const traffic = new Traffic(2026), v = target(traffic);
  assert.ok(traffic.startBreakdown(v.id));
  let passed = false;
  const followers = new Set(traffic.activeVehicles().filter(c => c.direction === 1 && c.lane === v.lane && c.progress < v.progress).map(c=>c.id));
  for (let i = 0; i < 60 * 30; i++) {
    traffic.step(player);
    const cars = traffic.activeVehicles(), blocked = cars.find(c => c.id === v.id)!;
    assert.ok(blocked.breakdown);
    assert.equal(blocked.change, undefined);
    passed ||= cars.some(c => followers.has(c.id) && c.lane !== v.lane && c.progress > blocked.progress + 10);
  }
  assert.ok(passed, 'at least one following car should pass in an adjacent lane');
});

test('automatic incidents are seeded, bounded, and spaced apart', () => {
  const a = new Traffic(27), b = new Traffic(27);
  let last = -Infinity, id: string | undefined, count = 0;
  for (let i = 0; i < 60 * 230; i++) {
    const p = { progress: i*STEP*22, offset: 0, speed: 22 };
    a.step(p); b.step(p);
    const cars = a.activeVehicles(), incidents = cars.filter(c=>c.breakdown);
    assert.ok(incidents.length <= 1 && cars.length <= MAX_TRAFFIC);
    if (i%60===0) assert.deepEqual(cars,b.activeVehicles());
    if (incidents[0] && incidents[0].id !== id) {
      assert.ok(a.time >= BREAKDOWN_FIRST && a.time-last >= BREAKDOWN_INTERVAL-1e-7);
      assert.equal(incidents[0].direction,1); count++; last = a.time;
    }
    id = incidents[0]?.id;
  }
  assert.ok(count >= 2);
});

test('a large relocation removes the old incident and warning', () => {
  const traffic = new Traffic(2026, false), v = target(traffic);
  assert.ok(traffic.startBreakdown(v.id));
  assert.ok(traffic.incidentAhead(0));
  traffic.step({progress:100000, offset:0, speed:0});
  assert.ok(!traffic.activeVehicles().some(c=>c.breakdown));
  assert.equal(traffic.incidentAhead(100000), undefined);
});
