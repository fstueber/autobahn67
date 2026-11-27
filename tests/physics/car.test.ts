import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { Car, initializePhysics } from '../../src/physics/car.ts';
import { MAX_SPEED, roadCenter, roadOffset, roadSlope, STEP } from '../../src/core/driving.ts';
import { GUARDRAIL_OFFSETS, GUARDRAIL_MAX_COLLIDERS, roadX } from '../../src/core/guardrails.ts';
import { Traffic, VEHICLE_LENGTH } from '../../src/traffic/traffic.ts';
import type { Controls } from '../../src/core/driving.ts';

const neutral: Controls = { steer: 0, throttle: 0, brake: 0 };
const gas: Controls = { ...neutral, throttle: 1 };
const brake: Controls = { ...neutral, brake: 1 };
before(async () => { await initializePhysics(); });
function advance(car: Car, seconds: number, input = neutral): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) car.step(input);
}
function withCar(run: (car: Car) => void): void {
  const car = new Car();
  try { advance(car, 1); run(car); } finally { car.dispose(); }
}

test('suspension settles with four wheels on the ground and finite telemetry', () => withCar(car => {
  assert.equal(car.groundedWheels, 4);
  assert.ok(car.body.translation().y > 0.35 && car.body.translation().y < 1);
  assert.ok(car.telemetry.speed < 1);
}));
test('throttle moves toward the windscreen (-Z), shifts gear and increases the odometer', () => withCar(car => {
  advance(car, 5, gas);
  assert.ok(car.progress > 20, `progress: ${car.progress}`);
  assert.ok(car.telemetry.speed > 25, `speed: ${car.telemetry.speed}`);
  assert.ok(car.telemetry.gear >= 2);
  assert.ok(car.telemetry.distance >= car.progress - 1);
}));
test('positive steering turns right, negative turns left, without lane snapping', () => {
  for (const steer of [-1, 1]) withCar(car => {
    advance(car, 2, gas);
    const x = car.body.translation().x;
    advance(car, 0.8, { ...gas, steer: steer * 0.65 });
    const dx = car.body.translation().x - x;
    assert.ok(dx * steer > 0.15, `steer=${steer}, dx=${dx}`);
  });
});
test('coasting reduces speed, and brake overrides throttle and stops the car', () => withCar(car => {
  advance(car, 4, gas);
  const initial = car.telemetry.speed;
  advance(car, 1);
  assert.ok(car.telemetry.speed < initial);
  advance(car, 5, { ...brake, throttle: 1 });
  assert.ok(car.telemetry.speed < 1, `speed after braking: ${car.telemetry.speed}`);
}));
test('recovery restores the right lane without adding teleport distance', () => withCar(car => {
  advance(car, 2, gas);
  const distance = car.telemetry.distance, progress = car.progress;
  car.reset();
  assert.equal(car.telemetry.speed, 0);
  assert.equal(car.telemetry.distance, distance);
  assert.ok(Math.abs(car.progress - progress) < 0.001);
  assert.ok(Math.abs(roadOffset(car.body.translation().x, progress) - 3.75) < 0.001);
}));
test('origin rebasing preserves progress and does not inflate the odometer', () => withCar(car => {
  const s = 2047.9, slope = roadSlope(s), heading = -Math.atan(slope);
  car.body.setTranslation({ x: roadCenter(s), y: 0.75, z: -s }, true);
  car.body.setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) }, true);
  car.body.setLinvel({ x: slope * 20, y: 0, z: -20 }, true);
  const distance = car.telemetry.distance;
  car.step(neutral);
  assert.ok(car.worldOrigin > 2048);
  assert.ok(Math.abs(car.body.translation().z) < 0.001);
  assert.ok(car.progress > s && car.progress < s + 1);
  assert.ok(car.telemetry.distance - distance < 1);
}));
test('speed governor enforces the maximum even with an externally imposed velocity', () => withCar(car => {
  car.body.setLinvel({ x: 0, y: 0, z: -MAX_SPEED * 1.2 }, true);
  car.step(gas);
  assert.ok(car.telemetry.speed <= 190.0001);
  const v = car.body.linvel();
  assert.ok(Math.hypot(v.x, v.z) <= MAX_SPEED + 0.0001);
}));

// Kinematic traffic uses the same road-relative pose as rendering. A static
// test vehicle makes the expected contact independent of the AI policy.

test('player cannot drive through a stopped traffic vehicle and contact is reported', () => withCar(car => {
  const base = new Traffic().sample(0).find(v => v.kind === 'sedan')!;
  const obstacle = { ...base, id: 'stopped', direction: 1 as const, lane: 0, progress: 18, offset: 3.75, speed: 0 };
  let hit = false;
  for (let i = 0; i < 360; i++) {
    car.step(gas, [obstacle]);
    hit ||= car.contactIds.includes(obstacle.id);
  }
  assert.ok(hit, 'expected a physical contact');
  assert.ok(car.progress < obstacle.progress - VEHICLE_LENGTH.sedan / 2, `progress ${car.progress}`);
  assert.equal(car.trafficColliderCount, 1);
  car.reset();
  assert.equal(car.trafficColliderCount, 0);
}));

test('adjacent and distant traffic do not block the player and stale proxies are removed', () => withCar(car => {
  const base = new Traffic().sample(0).find(v => v.kind === 'sedan')!;
  const adjacent = { ...base, id: 'adjacent', direction: 1 as const, lane: 1, progress: 15, offset: 0, speed: 0 };
  for (let i = 0; i < 240; i++) { car.step(gas, [adjacent, {...adjacent, id: 'distant', progress: 900}]); assert.equal(car.contactIds.length, 0); }
  assert.ok(car.progress > 15);
  car.step(neutral, []);
  assert.equal(car.trafficColliderCount, 0);
}));

test('traffic collider origin shift does not create a spurious collision', () => withCar(car => {
  const base = new Traffic().sample(0).find(v => v.kind === 'sedan')!;
  const s = 2047.9, slope = roadSlope(s), heading = -Math.atan(slope);
  car.body.setTranslation({ x: roadCenter(s) + 3.75 * Math.hypot(1,slope), y: .75, z: -s }, true);
  car.body.setRotation({ x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2) }, true);
  car.body.setLinvel({x:slope*20,y:0,z:-20}, true);
  const obstacle = { ...base, id:'rebase', direction:1 as const, lane:0, offset:3.75, progress:s+45, speed:0 };
  car.step(neutral,[obstacle]);
  assert.ok(car.worldOrigin > 2048);
  car.step(neutral,[obstacle]);
  assert.equal(car.contactIds.length,0);
  assert.equal(car.trafficColliderCount,1);
  assert.ok(car.telemetry.speed < 80);
}));

test('fuel burns with engine running and recovery preserves tank and range', () => withCar(car => {
  const initial = car.telemetry.fuel.litres;
  advance(car, 4, gas);
  assert.ok(car.telemetry.fuel.litres < initial);
  const before = car.telemetry.fuel;
  car.reset();
  assert.equal(car.telemetry.fuel.litres, before.litres);
  assert.equal(car.telemetry.fuel.rangeKm, before.rangeKm);
  assert.equal(car.requestRoadsideAssistance(), false);
}));

test('empty car cannot accelerate but can brake; stopped assistance restores drive', () => {
  const car = new Car(0);
  try {
    advance(car, 3, gas); assert.ok(car.telemetry.speed < 1); assert.equal(car.telemetry.rpm, 0);
    car.body.setLinvel({ x: 0, y: 0, z: -10 }, true);
    assert.equal(car.requestRoadsideAssistance(), false);
    advance(car, 3, brake); assert.ok(car.telemetry.speed < 1);
    assert.equal(car.requestRoadsideAssistance(), true); assert.equal(car.telemetry.fuel.litres, 5);
    assert.equal(car.requestRoadsideAssistance(), false); assert.equal(car.telemetry.rpm, 850);
    advance(car, 3, gas); assert.ok(car.telemetry.speed > 10);
  } finally { car.dispose(); }
});

test('a near-empty moving vehicle loses drive without an abrupt teleport', () => {
  const car = new Car(.00001);
  try {
    car.body.setLinvel({ x: 0, y: 0, z: -20 }, true);
    // The imposed speed triggers an automatic upshift. During its torque cut,
    // fuel flow may be zero, so exhaustion need not occur on the first tick.
    for (let i = 0; i < Math.ceil(1 / STEP) && !car.telemetry.fuel.empty; i++) {
      const previous = car.progress;
      car.step(gas);
      const displacement = car.progress - previous;
      assert.ok(displacement > 0 && displacement < 1, `unexpected movement: ${displacement} m`);
    }
    assert.equal(car.telemetry.fuel.empty, true, 'expected fuel exhaustion within one second');
    assert.equal(car.telemetry.fuel.litres, 0);
    assert.equal(car.telemetry.rpm, 0);
    assert.equal(car.telemetry.operation.running, false);
    const speedAtExhaustion = car.telemetry.speed;
    assert.ok(speedAtExhaustion > 50, 'fuel exhaustion must not stop the car abruptly');
    // With the accelerator still held, the car must coast rather than regain drive.
    for (let i = 0; i < Math.round(1 / STEP); i++) {
      const previous = car.progress;
      car.step(gas);
      const displacement = car.progress - previous;
      assert.ok(displacement > 0 && displacement < 1, `unexpected coasting movement: ${displacement} m`);
    }
    assert.ok(car.telemetry.speed < speedAtExhaustion);
    assert.equal(car.telemetry.fuel.empty, true);
    assert.equal(car.telemetry.rpm, 0);
  } finally { car.dispose(); }
});

test('reverse moves backwards and is capped at 25 km/h, directional shift is interlocked', () => withCar(car => {
  assert.equal(car.selectGear('R', 1), 'accelerator');
  assert.equal(car.selectGear('R', 0), 'ok');
  const start = car.progress;
  advance(car, 4, gas);
  assert.ok(car.progress < start - 2);
  assert.ok(car.telemetry.speed > 3 && car.telemetry.speed <= 25.001);
  assert.equal(car.selectGear('D', 0), 'moving');
  advance(car, 3, brake);
  assert.equal(car.selectGear('D', 0), 'ok');
  assert.equal(car.telemetry.operation.selector, 'D');
}));

test('neutral and park cannot drive, ignition off saves fuel, and restarting restores drive', () => withCar(car => {
  assert.equal(car.selectGear('N', 0), 'ok');
  advance(car, 2, gas); assert.ok(car.telemetry.speed < 1); assert.ok(car.telemetry.rpm > 3000);
  assert.equal(car.selectGear('P', 0), 'ok');
  assert.equal(car.toggleIgnition(1), 'ok');
  const fuel = car.telemetry.fuel.litres;
  advance(car, 3, gas); assert.equal(car.telemetry.fuel.litres, fuel); assert.equal(car.telemetry.rpm, 0);
  car.reset(); assert.equal(car.telemetry.operation.running, false); assert.equal(car.telemetry.operation.selector, 'P');
  assert.equal(car.toggleIgnition(1), 'ok'); assert.equal(car.selectGear('D', 0), 'ok');
  advance(car, 3, gas); assert.ok(car.telemetry.speed > 10);
}));

test('parking brake holds even in drive and remains engaged after recovery', () => withCar(car => {
  assert.equal(car.toggleParkingBrake(0), 'ok');
  advance(car, 3, gas); assert.ok(car.telemetry.speed < 1);
  car.reset(); assert.equal(car.telemetry.operation.parkingBrake, true);
  assert.equal(car.toggleParkingBrake(0), 'brake'); assert.equal(car.toggleParkingBrake(1), 'ok');
  advance(car, 3, gas); assert.ok(car.telemetry.speed > 10);
}));

// Test actual rigid-body contacts independently of steering calibration. The
// car is placed inside each rail and given a velocity directed through it.
test('solid guardrails stop high-speed impacts on all three barriers, including chunk seams', () => {
  for (const [rail, side] of [[GUARDRAIL_OFFSETS[0], -1], [GUARDRAIL_OFFSETS[1], 1], [GUARDRAIL_OFFSETS[2], -1]] as const) {
    for (const s of [0, 160, 2049, -160]) withCar(car => {
      const x = roadX(s, rail - side * 4);
      car.body.setTranslation({ x, y: .65, z: -s }, true);
      const heading = -side * Math.PI / 2;
      car.body.setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) }, true);
      car.body.setLinvel({ x: side * MAX_SPEED, y: 0, z: 0 }, true);
      let hit = false;
      for (let i = 0; i < 30; i++) {
        car.step(neutral);
        hit ||= car.guardrailContact || car.collisionTime > 0;
        const p = car.body.translation();
        assert.ok(side * (p.x - roadX(car.progress, rail)) < .05, `crossed rail ${rail} at ${s}`);
        assert.equal(car.contactIds.length, 0, 'guardrail must not be reported as a traffic vehicle');
        assert.equal(car.recoveryCount, 0, 'collision must not teleport the player');
      }
      assert.ok(hit, `no guardrail contact at ${s}, rail ${rail}`);
      assert.equal(car.guardrailColliderCount, GUARDRAIL_MAX_COLLIDERS);
    });
  }
});

test('guardrail streaming remains bounded after long travel, reversal and recovery', () => withCar(car => {
  for (const s of [2049, 10000, -10000, 0]) {
    car.body.setTranslation({ x: roadX(s, 0), y: .65, z: car.worldOrigin - s }, true);
    car.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    car.step(neutral); car.step(neutral);
    assert.equal(car.guardrailColliderCount, GUARDRAIL_MAX_COLLIDERS);
    assert.equal(car.guardrailContact, false);
    car.reset();
    assert.equal(car.guardrailColliderCount, GUARDRAIL_MAX_COLLIDERS);
  }
}));


test('guardrail impact damages condition; road recovery preserves damage and fuel', () => withCar(car => {
  const rail = GUARDRAIL_OFFSETS[1];
  car.body.setTranslation({ x: roadX(0, rail - 4), y: .65, z: 0 }, true);
  car.body.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true);
  car.body.setLinvel({ x: MAX_SPEED, y: 0, z: 0 }, true);
  for (let i = 0; i < 30 && car.telemetry.condition.health === 100; i++) car.step(neutral);
  assert.ok(car.telemetry.condition.health < 100, 'expected a damaging contact');
  const condition = car.telemetry.condition, fuel = car.telemetry.fuel.litres;
  car.body.setLinvel({ x: 0, y: 0, z: -5 }, true);
  assert.equal(car.requestEmergencyRepair(), false, 'cannot repair while moving');
  car.reset();
  assert.deepEqual(car.telemetry.condition, condition);
  assert.equal(car.telemetry.fuel.litres, fuel);
  if (condition.repairAvailable) {
    assert.equal(car.requestEmergencyRepair(), true);
    assert.ok(car.telemetry.condition.health >= 75);
    assert.equal(car.telemetry.fuel.litres, fuel);
    assert.equal(car.requestEmergencyRepair(), false);
  }
}));
