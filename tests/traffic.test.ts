import test from 'node:test';
import assert from 'node:assert/strict';
import { Traffic, trafficPose, playerSignalsTowardLane, MAX_TRAFFIC, TRAFFIC_AHEAD, TRAFFIC_BEHIND, VEHICLE_LENGTH } from '../src/traffic/traffic.ts';
import type { TrafficPlayer } from '../src/traffic/traffic.ts';
import { LANE_WIDTH, OPPOSITE_CENTER, roadOffset, roadSlope, STEP } from '../src/core/driving.ts';

const advance = (traffic: Traffic, ticks: number, player?: TrafficPlayer) => { for (let i = 0; i < ticks; i++) traffic.step(player); };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

test('initial motorway is populated on all six lanes and starts clear of the player', () => {
  const cars = new Traffic().sample(0);
  assert.equal(new Set(cars.map(v => `${v.direction}:${v.lane}`)).size, 6);
  for (const kind of ['truck', 'sedan', 'hatchback']) assert.ok(cars.some(v => v.kind === kind));
  assert.ok(cars.every(v => Math.abs(v.progress) >= 45));
  assert.ok(cars.every(v => v.kind !== 'truck' || v.lane === 0));
  assert.equal(new Set(cars.map(v => v.id)).size, cars.length);
});

test('fixed-step traffic advances in its own direction with stable model and driver identity', () => {
  const traffic = new Traffic();
  const before = traffic.sample(0);
  advance(traffic, 120);
  close(traffic.time, 120 * STEP);
  const after = new Map(traffic.sample(0).map(v => [v.id, v]));
  for (const direction of [1, -1]) {
    const car = before.find(v => v.direction === direction && after.has(v.id))!;
    assert.ok(car);
    const moved = after.get(car.id)!;
    assert.ok(direction * (moved.progress - car.progress) > 0);
    assert.equal(moved.color, car.color); assert.equal(moved.kind, car.kind);
    assert.deepEqual(moved.profile, car.profile);
  }
});

test('sampling has no side effects and paused traffic is stationary', () => {
  const traffic = new Traffic(); advance(traffic, 20);
  const before = traffic.sample(100);
  assert.deepEqual(traffic.sample(50000), []); traffic.sample(-10000);
  assert.deepEqual(traffic.sample(100), before);
  close(traffic.time, 20 * STEP);
});

test('same seed and player trajectory reproduce traffic independently of sampling', () => {
  const a = new Traffic(18), b = new Traffic(18), c = new Traffic(19);
  for (let i = 0; i < 2000; i++) {
    const player = { progress: i * .5, offset: LANE_WIDTH, speed: 30 };
    a.step(player); b.step(player); c.step(player);
    a.sample(-500); b.sample(9000);
  }
  assert.deepEqual(a.sample(1000), b.sample(1000));
  assert.notDeepEqual(a.sample(1000), c.sample(1000));
});

test('streaming stays within the fixed budget during long drives and teleports', () => {
  const traffic = new Traffic();
  for (let i = 0; i < 36000; i++) {
    const s = i < 18000 ? i * .85 : (36000 - i) * .5 + 100000;
    traffic.step({ progress: s, offset: LANE_WIDTH, speed: i < 18000 ? 51 : -30 });
    if (i % 60 !== 0) continue;
    const cars = traffic.sample(s);
    assert.ok(cars.length > 0 && cars.length <= MAX_TRAFFIC);
    assert.ok(traffic.activeCount <= MAX_TRAFFIC);
    assert.ok(cars.every(v => v.progress >= s - TRAFFIC_BEHIND && v.progress <= s + TRAFFIC_AHEAD));
    assert.equal(new Set(cars.map(v => v.id)).size, cars.length);
  }
});

test('fixed-lane mode preserves AI bumper gaps under congestion', () => {
  const traffic = new Traffic(2026, false);
  for (let i = 0; i < 18000; i++) {
    traffic.step({ progress: 300, offset: LANE_WIDTH, speed: 0 });
    if (i % 10 !== 0) continue;
    const cars = traffic.sample(300);
    for (const direction of [1, -1]) for (const lane of [0, 1, 2]) {
      const stream = cars.filter(v => v.direction === direction && v.lane === lane).sort((a,b) => direction * (b.progress - a.progress));
      for (let j = 1; j < stream.length; j++) {
        const a = stream[j - 1], b = stream[j];
        const gap = direction * (a.progress - b.progress) - (VEHICLE_LENGTH[a.kind] + VEHICLE_LENGTH[b.kind]) / 2;
        assert.ok(gap >= b.profile.minimumGap - 1e-8, `gap ${gap}`);
      }
      assert.ok(stream.every(v => v.offset === (direction === 1 ? 0 : OPPOSITE_CENTER) + direction * (1 - lane) * LANE_WIDTH));
    }
  }
});

test('traffic aligns with curved lanes and faces the correct direction after origin rebasing', () => {
  const traffic = new Traffic(); traffic.step({ progress: 4500, offset: LANE_WIDTH, speed: 0 });
  assert.ok(traffic.sample(4500).length > 0);
  for (const vehicle of traffic.sample(4500)) {
    const a = trafficPose(vehicle, 4096), b = trafficPose(vehicle, 6144);
    close(roadOffset(a.x, vehicle.progress), vehicle.offset);
    close(a.x, b.x); close(b.z - a.z, 2048); close(a.yaw, b.yaw);
    close(Math.sin(a.yaw), -vehicle.direction * Math.sin(Math.atan(roadSlope(vehicle.progress))));
    close(Math.cos(a.yaw), vehicle.direction * Math.cos(Math.atan(roadSlope(vehicle.progress))));
  }
});

test('invalid sampling and player coordinates do not populate or advance traffic', () => {
  const traffic = new Traffic();
  const before = traffic.sample(0);
  assert.deepEqual(traffic.sample(NaN), []); assert.deepEqual(traffic.sample(Infinity), []);
  traffic.step({ progress: NaN, offset: 0, speed: 0 });
  assert.equal(traffic.time, 0); assert.deepEqual(traffic.sample(0), before);
});

test('drivers have varied desired speeds and trucks have longer headways', () => {
  const cars = new Traffic().sample(0);
  assert.ok(new Set(cars.map(v => v.profile.desiredSpeed)).size > 10);
  for (const car of cars) {
    assert.ok(car.speed < car.profile.desiredSpeed);
    if (car.kind === 'truck') { assert.ok(car.profile.headway >= 1.9); assert.ok(car.profile.desiredSpeed <= 90 / 3.6); assert.ok(car.profile.acceleration <= 1); }
    else assert.ok(car.profile.acceleration >= 1.1);
  }
});

test('fixed-lane traffic responds to a stopped player and illuminates brake lights', () => {
  const traffic = new Traffic(2026, false);
  const car = traffic.sample(0).find(v => v.direction === 1 && v.lane === 0 && v.progress > 0)!;
  const player = { progress: car.progress + 100, offset: car.offset, speed: 0 };
  let braked = false;
  for (let i = 0; i < 1200; i++) {
    traffic.step(player);
    const current = traffic.sample(player.progress).find(v => v.id === car.id)!;
    braked ||= current.braking;
    assert.ok(current.speed >= 0);
  }
  const stopped = traffic.sample(player.progress).find(v => v.id === car.id)!;
  assert.ok(braked); assert.ok(stopped.speed < .25, `speed ${stopped.speed}`);
  assert.ok(stopped.progress < player.progress - 1.85 - VEHICLE_LENGTH[stopped.kind] / 2);
  advance(traffic, 900, { ...player, offset: 40 });
  const resumed = traffic.sample(player.progress).find(v => v.id === car.id)!;
  assert.ok(resumed.speed > 5);
});

test('oncoming traffic reacts to a player in its carriageway, not across the median', () => {
  const a = new Traffic(), b = new Traffic();
  const car = a.sample(0).find(v => v.direction === -1 && v.lane === 1 && v.progress > 0)!;
  const obstacle = { progress: car.progress - 35, offset: car.offset, speed: 0 };
  a.step(obstacle); b.step({ ...obstacle, offset: 0 });
  const x = a.sample(obstacle.progress).find(v => v.id === car.id)!;
  const y = b.sample(obstacle.progress).find(v => v.id === car.id)!;
  assert.ok(x.braking); assert.ok(x.speed < y.speed);
});

test('a player straddling a lane line is considered an obstacle by both adjacent lanes', () => {
  const a = new Traffic(), b = new Traffic();
  const player = { progress: 150, offset: LANE_WIDTH / 2, speed: 0 };
  a.step(player); b.step({ ...player, offset: 40 });
  for (const lane of [0,1]) {
    const candidates = a.sample(150).filter(v => v.direction === 1 && v.lane === lane && v.progress < 150);
    assert.ok(candidates.some(v => v.acceleration < b.sample(150).find(w => w.id === v.id)!.acceleration));
  }
});

test('new motorway vehicles inside a posted 120 km/h zone start within its limit',()=>{
  const traffic=new Traffic(2026,false);
  traffic.step({progress:2650,offset:LANE_WIDTH,speed:33});
  const limited=traffic.activeVehicles().filter(v=>v.direction===1&&v.progress>=2451&&v.progress<2849);
  assert.ok(limited.length>0);
  assert.ok(limited.every(v=>v.speed<=120/3.6+1e-8));
  assert.ok(limited.some(v=>v.profile.desiredSpeed>120/3.6));
});

test('reversing the view streams the opposite horizon without replacing nearby vehicles',()=>{
  const traffic=new Traffic(2026,false);
  const before=traffic.activeVehicles().filter(v=>Math.abs(v.progress)<155);
  traffic.step({progress:0,offset:OPPOSITE_CENTER,speed:-20,viewDirection:-1});
  assert.equal(traffic.viewDirection,-1);
  const after=traffic.sample(0);
  assert.ok(after.some(v=>v.progress<-500));
  assert.ok(after.every(v=>v.progress>=-TRAFFIC_AHEAD&&v.progress<=TRAFFIC_BEHIND));
  assert.ok(before.every(v=>traffic.activeVehicles().some(a=>a.id===v.id)));
  assert.ok(traffic.activeCount<=MAX_TRAFFIC);
  for(let i=0;i<1000;i++)traffic.step({progress:-i*.5,offset:OPPOSITE_CENTER,speed:-30,viewDirection:-1});
  assert.ok(traffic.sample(-500).some(v=>v.progress<-800));
  assert.ok(traffic.activeCount<=MAX_TRAFFIC);
});


test('opposite motorway drivers reserve their intended adjacent lane only in their driving direction',()=>{
  const player={progress:0,offset:OPPOSITE_CENTER,speed:-20,viewDirection:-1 as const,signal:'left' as const};
  assert.equal(playerSignalsTowardLane(player,-1,2),true);
  assert.equal(playerSignalsTowardLane(player,-1,0),false);
  assert.equal(playerSignalsTowardLane(player,1,2),false);
  assert.equal(playerSignalsTowardLane({...player,speed:5},-1,2),false);
});
