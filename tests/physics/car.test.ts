import { cityBusRoute, atCityBusStop } from '../../src/core/city-transit.ts';
import { city, cityBoxes } from '../../src/core/city.ts';
import { garageExitLayout, garageExitPath } from "../../src/core/garage-exit.ts";
import { motorwayTunnel, tunnelChunkIndices } from '../../src/core/tunnel.ts';
import { villageGarage, garagePoint, garageFloor, garageRamps, rampHeight } from "../../src/core/garage.ts";
import { interchange, bridgeHeight, bridgeSupports, BRIDGE_HEIGHT, westBand, eastEntryBand, WEST_COUNTRY } from '../../src/core/interchange.ts';
import { serviceArea, STATION_PAIR_MAX_SOLIDS } from '../../src/core/service-area.ts';
import { junction, serviceSection, stationProgress, stationWorldOffset, oppositeServiceSection } from '../../src/core/road-network.ts';
import { ruralRoute, ruralCenter } from '../../src/core/rural-road.ts';
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { Car, initializePhysics } from '../../src/physics/car.ts';
import { OPPOSITE_CENTER, LANE_WIDTH, MAX_SPEED, roadCenter, roadOffset, roadSlope, STEP } from '../../src/core/driving.ts';
import { GUARDRAIL_OFFSETS, GUARDRAIL_MAX_COLLIDERS, ROAD_SAMPLE, guardrailSpans, guardrailWindow, roadX } from '../../src/core/guardrails.ts';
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

// Openings and separated service roads change the number of rails per sample.
function assertGuardrailCount(car: Car, streamedProgress: number): void {
  const { first, last } = guardrailWindow(streamedProgress);
  let expected = 0;
  for (let i = first; i <= last; i++) expected += guardrailSpans(i).length;
  assert.ok(expected <= GUARDRAIL_MAX_COLLIDERS);
  assert.equal(car.guardrailColliderCount, expected, `guardrails at ${streamedProgress} m`);
}

function stepAndCheckGuardrails(car: Car): void {
  const progress = car.progress, origin = car.worldOrigin;
  car.step(neutral);
  // Streaming normally happens before stepping, and again after an origin shift.
  assertGuardrailCount(car, car.worldOrigin === origin ? progress : car.progress);
}

// Test actual rigid-body contacts independently of steering calibration. The
// car is placed inside each rail and given a velocity directed through it.
test('solid guardrails stop high-speed impacts on all three barriers, including chunk seams', () => {
  for (const [rail, side] of [[GUARDRAIL_OFFSETS[0], -1], [GUARDRAIL_OFFSETS[1], 1], [GUARDRAIL_OFFSETS[2], -1]] as const) {
    // The longer auxiliary lanes in v0.4.26 open the outer rails at
    // 160 m and 2049 m. Use closed sections, retaining chunk seams and rebasing.
    for (const s of [0, 480, 4161, -640]) withCar(car => {
      const index = Math.floor(s / ROAD_SAMPLE);
      for (let i = index - 3; i <= index + 3; i++) {
        assert.ok(guardrailSpans(i).some(span => span.left === rail && span.right === rail),
          `test requires a continuous rail ${rail} at sample ${i}`);
      }
      const x = roadX(s, rail - side * 4);
      car.body.setTranslation({ x, y: .65, z: -s }, true);
      const heading = -side * Math.PI / 2;
      car.body.setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) }, true);
      car.body.setLinvel({ x: side * MAX_SPEED, y: 0, z: 0 }, true);
      let hit = false;
      for (let i = 0; i < 30; i++) {
        stepAndCheckGuardrails(car);
        hit ||= car.guardrailContact || car.collisionTime > 0;
        const p = car.body.translation();
        assert.ok(side * (p.x - roadX(car.progress, rail)) < .05, `crossed rail ${rail} at ${s}`);
        assert.equal(car.contactIds.length, 0, 'guardrail must not be reported as a traffic vehicle');
        assert.equal(car.recoveryCount, 0, 'collision must not teleport the player');
      }
      assert.ok(hit, `no guardrail contact at ${s}, rail ${rail}`);
    });
  }
});

test('auxiliary lane opening allows crossing the former outer guardrail without contact', () => withCar(car => {
  const s = 160, rail = GUARDRAIL_OFFSETS[1];
  const index = Math.floor(s / ROAD_SAMPLE);
  for (let i = index - 3; i <= index + 3; i++) {
    assert.ok(!guardrailSpans(i).some(span => span.left === rail && span.right === rail));
  }
  car.body.setTranslation({ x: roadX(s, rail - 4), y: .65, z: -s }, true);
  car.body.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true);
  car.body.setLinvel({ x: MAX_SPEED, y: 0, z: 0 }, true);
  let crossed = false;
  for (let i = 0; i < 30 && !crossed; i++) {
    stepAndCheckGuardrails(car);
    assert.equal(car.guardrailContact, false);
    assert.equal(car.collisionTime, 0);
    assert.equal(car.recoveryCount, 0);
    crossed = car.body.translation().x > roadX(car.progress, rail) + .05;
  }
  assert.ok(crossed, 'the former outer rail must not block the auxiliary lane');
}));

test('guardrail streaming remains bounded after long travel, reversal and recovery', () => withCar(car => {
  const rural = ruralRoute(0), previous = ruralRoute(-3);
  for (const s of [2049, 10000, -10000, rural.exit + 60, rural.merge - 60,
    previous.exit + 60, previous.merge - 60, junction(0).serviceStart + 80, 0]) {
    car.body.setTranslation({ x: roadX(s, 0), y: .65, z: car.worldOrigin - s }, true);
    car.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    stepAndCheckGuardrails(car); stepAndCheckGuardrails(car);
    assert.equal(car.guardrailContact, false);
    const recoveryProgress = car.progress;
    car.reset();
    assertGuardrailCount(car, recoveryProgress);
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

// Crossing the former right-side rail in the exit opening must not cause contact.
test('service exit opens the old guardrail and the separated road has normal grip', () => withCar(car => {
  const j = junction(0), s = j.exit + 72;
  car.body.setTranslation({ x: roadX(s, 5.5), y: .65, z: car.worldOrigin - s }, true);
  car.body.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true);
  car.body.setLinvel({ x: 8, y: 0, z: 0 }, true);
  for (let i = 0; i < 40; i++) { car.step(neutral); assert.equal(car.guardrailContact, false); }
  assert.ok(car.body.translation().x > roadX(car.progress, GUARDRAIL_OFFSETS[1]));
  const p = j.serviceStart + 80;
  car.body.setTranslation({ x: roadX(p, serviceSection(p)!.center), y: .65, z: car.worldOrigin - p }, true);
  car.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  car.step(neutral);
  assert.equal(car.telemetry.offroad, false);
  assert.equal(car.recoveryCount, 0);
  assert.ok(car.guardrailColliderCount <= GUARDRAIL_MAX_COLLIDERS);
}));


test('a car can cross the old service-road barrier into the wider forecourt without recovery', () => withCar(car => {
  const p = junction(0).serviceStart + 125;
  car.body.setTranslation({ x: roadX(p, 30), y: .65, z: car.worldOrigin - p }, true);
  car.body.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true);
  car.body.setLinvel({ x: 12, y: 0, z: 0 }, true);
  for (let i = 0; i < 110; i++) {
    car.step(neutral);
    assert.equal(car.guardrailContact, false);
    assert.equal(car.facilityContact, false);
  }
  assert.ok(roadOffset(car.body.translation().x, car.progress) > 45);
  assert.equal(car.recoveryCount, 0);
  assert.equal(car.telemetry.offroad, false);
}));

test('petrol pump islands are solid, use impact feedback and remain bounded after rebasing', () => withCar(car => {
  const b = serviceArea(1).boxes.find(b => b.id.endsWith('pump-160'))!;
  car.body.setTranslation({ x: b.x - 8, y: .65, z: car.worldOrigin - b.progress }, true);
  car.body.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true);
  car.body.setLinvel({ x: 12, y: 0, z: 0 }, true);
  let contact = false;
  for (let i = 0; i < 100; i++) { car.step(neutral); contact ||= car.facilityContact; }
  assert.ok(contact, 'expected contact with a pump or island');
  assert.ok(car.body.translation().x < b.x, 'must not pass through the pump');
  assert.ok(car.telemetry.condition.health < 100);
  assert.equal(car.recoveryCount, 0);
  assert.ok(car.facilityColliderCount > 0 && car.facilityColliderCount <= STATION_PAIR_MAX_SOLIDS);
  assert.ok(car.worldOrigin > 2048);
  car.body.setTranslation({ x: roadX(b.progress + 500, 0), y: .65, z: car.worldOrigin - b.progress - 500 }, true);
  car.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  car.step(neutral);
  assert.equal(car.facilityColliderCount, 0);
}));

test('a parked engine-off vehicle can refuel only at its actual bay without restarting', () => withCar(car => {
  const bay = serviceArea(0).bays[0];
  assert.equal(car.refuelAtPump(5,bay.id),0);
  car.body.setTranslation({x:bay.x,y:.65,z:car.worldOrigin-bay.progress},true);
  car.body.setRotation({x:0,y:Math.sin(bay.yaw/2),z:0,w:Math.cos(bay.yaw/2)},true);
  car.body.setLinvel({x:0,y:0,z:0},true);
  assert.equal(car.selectGear('P',0),'ok');
  assert.equal(car.pumpAccess.status,'engine');
  assert.equal(car.refuelAtPump(5,bay.id),0);
  assert.equal(car.toggleIgnition(1),'ok');
  assert.equal(car.pumpAccess.status,'ready');
  const before=car.telemetry.fuel.litres;
  car.setPumpOccupancy(b => b.id === bay.id);
  assert.equal(car.pumpAccess.status,'occupied');
  assert.equal(car.refuelAtPump(5,bay.id),0);
  assert.equal(car.telemetry.fuel.litres,before);
  car.setPumpOccupancy(() => false);
  assert.equal(car.pumpAccess.status,'ready');
  assert.equal(car.refuelAtPump(5,'wrong-bay'),0);
  assert.equal(car.refuelAtPump(5,bay.id),5);
  assert.ok(Math.abs(car.telemetry.fuel.litres-before-5)<1e-8);
  assert.equal(car.telemetry.operation.running,false);
  assert.equal(car.telemetry.rpm,0);
  car.refuelAtPump(100,bay.id);
  assert.equal(car.telemetry.fuel.litres,50);
  assert.equal(car.pumpAccess.status,'full');
}));

test('workshop repair is bound to actual parked bay, restores condition without refuelling or starting engine', () => withCar(car => {
  const rail = GUARDRAIL_OFFSETS[1];
  car.body.setTranslation({ x: roadX(0, rail - 4), y: .65, z: 0 }, true);
  car.body.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true);
  car.body.setLinvel({ x: MAX_SPEED, y: 0, z: 0 }, true);
  for (let i=0;i<30 && car.telemetry.condition.health===100;i++) car.step(neutral);
  assert.ok(car.telemetry.condition.health<100);
  const bay=serviceArea(0).repairBays[0];
  assert.equal(car.repairAtWorkshop(.1,bay.id),undefined);
  car.body.setTranslation({x:bay.x,y:.65,z:car.worldOrigin-bay.progress},true);
  car.body.setRotation({x:0,y:Math.sin(bay.yaw/2),z:0,w:Math.cos(bay.yaw/2)},true);
  car.body.setLinvel({x:0,y:0,z:0},true);
  assert.equal(car.selectGear('P',0),'ok');
  if(car.telemetry.operation.running) assert.equal(car.toggleIgnition(1),'ok');
  assert.equal(car.workshopAccess.status,'ready');
  const fuel=car.telemetry.fuel.litres;
  const health=car.telemetry.condition.health;
  car.setPumpOccupancy(b => b.id === bay.id);
  assert.equal(car.workshopAccess.status,'occupied');
  assert.equal(car.repairAtWorkshop(.1,bay.id),undefined);
  assert.equal(car.telemetry.condition.health,health);
  car.setPumpOccupancy(() => false);
  assert.equal(car.workshopAccess.status,'ready');
  assert.equal(car.repairAtWorkshop(.1,'wrong-bay'),undefined);
  for(let i=0;i<100 && car.workshopAccess.status==='ready';i++) car.repairAtWorkshop(.1,bay.id);
  assert.equal(car.telemetry.condition.health,100);
  assert.equal(car.workshopAccess.status,'serviced');
  assert.equal(car.telemetry.fuel.litres,fuel);
  assert.equal(car.telemetry.operation.running,false);
  assert.equal(car.telemetry.rpm,0);
}));

test('wet road reduces service braking at equal initial speed; clearing rain restores dry response', () => {
  const measure = (wet: boolean, clearAgain = false) => {
    const car = new Car();
    try {
      advance(car, 1);
      car.setWeather({ daylight:'day', precipitation:wet ? 'rain' : 'clear' });
      if (clearAgain) car.setWeather({ daylight:'day', precipitation:'clear' });
      const q = car.body.rotation();
      car.body.setLinvel({ x:-2*(q.x*q.z+q.w*q.y)*20, y:0, z:-(1-2*(q.x*q.x+q.y*q.y))*20 }, true);
      advance(car, .75, brake);
      return car.telemetry.speed;
    } finally { car.dispose(); }
  };
  const dry = measure(false), wet = measure(true), restored = measure(true, true);
  assert.ok(wet > dry + .1, `wet=${wet}, dry=${dry}`);
  assert.ok(Math.abs(restored-dry)<.01);
});

test('bridge deck supports raycast wheels above the motorway and survives a floating-origin rebase',()=>withCar(car=>{
  const j=interchange(ruralRoute(0)),x=j.highEast-5;
  car.body.setTranslation({x,y:bridgeHeight(j,x)+.75,z:car.worldOrigin-j.progress-2.2},true);
  car.body.setRotation({x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2},true);
  car.body.setLinvel({x:0,y:0,z:0},true);
  advance(car,1);
  assert.equal(car.recoveryCount,0);assert.equal(car.groundedWheels,4);
  assert.equal(car.bridgeColliderCount,3+bridgeSupports(j).length);
  assert.ok(car.body.translation().y>BRIDGE_HEIGHT+.3);
  assert.ok(car.worldOrigin!==0);
  advance(car,2,{...gas,throttle:.4});
  assert.ok(car.body.translation().x<x-2);assert.ok(car.body.translation().y>BRIDGE_HEIGHT+.25);
  assert.equal(car.recoveryCount,0);assert.equal(car.telemetry.offroad,false);
  car.body.setTranslation({x:roadX(j.exit+150,0),y:.75,z:car.worldOrigin-j.exit-150},true);
  car.body.setLinvel({x:0,y:0,z:0},true);advance(car,.1);
  assert.equal(car.bridgeColliderCount,0);
}));

test('motorway suspension remains on ground beneath the bridge in both directions',()=>{
  const j=interchange(ruralRoute(0));
  for(const offset of [0,OPPOSITE_CENTER])withCar(car=>{
    car.body.setTranslation({x:roadX(j.progress,offset),y:.75,z:car.worldOrigin-j.progress},true);
    car.body.setLinvel({x:0,y:0,z:0},true);advance(car,1);
    assert.equal(car.groundedWheels,4);assert.ok(car.body.translation().y<1);
    assert.equal(car.recoveryCount,0);assert.equal(car.telemetry.offroad,false);
    assert.equal(car.bridgeColliderCount,3+bridgeSupports(j).length);
  });
});


test('recovery on the opposite motorway keeps the car in that carriageway',()=>withCar(car=>{
  const j=interchange(ruralRoute(0)),p=j.entry-100;
  car.body.setTranslation({x:roadX(p,OPPOSITE_CENTER),y:.65,z:car.worldOrigin-p},true);
  car.reset();
  assert.ok(Math.abs(roadOffset(car.body.translation().x,car.progress)-(OPPOSITE_CENTER-LANE_WIDTH))<1e-5);
  const q=car.body.rotation();assert.ok(1-2*(q.x*q.x+q.y*q.y)<-.8);
}));

test('all five underground garage floors support the car without recovery or ground-level interference',()=>{
  const g=villageGarage(ruralRoute(0));
  withCar(car=>{
    for(let level=1;level<=5;level++){
      const p=garagePoint(g,55,0,garageFloor(level)+.75);
      car.body.setTranslation({x:p.x,y:p.y,z:car.worldOrigin-p.progress},true);
      car.body.setRotation({x:0,y:0,z:0,w:1},true);
      car.body.setLinvel({x:0,y:0,z:0},true);car.body.setAngvel({x:0,y:0,z:0},true);
      advance(car,1,brake);
      assert.equal(car.recoveryCount,0);assert.equal(car.groundedWheels,4);
      assert.ok(Math.abs(car.body.translation().y-garageFloor(level)-.65)<.4);
      assert.ok(car.garageColliderCount>0);assert.equal(car.telemetry.offroad,false);
    }
    assert.notEqual(car.worldOrigin,0);
    const roof=garagePoint(g,55,0,.75);
    car.body.setTranslation({x:roof.x,y:roof.y,z:car.worldOrigin-roof.progress},true);
    car.body.setLinvel({x:0,y:0,z:0},true);advance(car,1,brake);
    assert.equal(car.groundedWheels,4);assert.ok(car.body.translation().y>.35);
    const p=ruralRoute(0).exit;
    car.body.setTranslation({x:roadX(p,0),y:.75,z:car.worldOrigin-p},true);car.body.setLinvel({x:0,y:0,z:0},true);advance(car,.2,brake);
    assert.equal(car.garageColliderCount,0);
  });
});
test('open entrance descends through the excavated ground and has a real sloping suspension surface',()=>{
  for(const scenic of [false,true])withCar(car=>{
    const g=villageGarage(ruralRoute(0),scenic),ramp=garageRamps()[0],u=18;
    const p=garagePoint(g,u,0,rampHeight(ramp,u)!+.75),yaw=-g.side*Math.PI/2;
    car.body.setTranslation({x:p.x,y:p.y,z:car.worldOrigin-p.progress},true);
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    car.body.setLinvel({x:0,y:0,z:0},true);advance(car,1,brake);
    assert.equal(car.recoveryCount,0);assert.equal(car.groundedWheels,4);
    assert.ok(car.body.translation().y<-.5);assert.equal(car.telemetry.offroad,false);
  });
});


test('both tunnel portals support continuous ground-level driving and stream through origin rebases',()=>{
  const t=motorwayTunnel(0);
  for(const direction of [1,-1] as const)withCar(car=>{
    const offset=direction===1?0:OPPOSITE_CENTER;
    const p=direction===1?t.start-12:t.end+12;
    const heading=-Math.atan(roadSlope(p))+(direction===-1?Math.PI:0);
    car.body.setTranslation({x:roadX(p,offset),y:.75,z:car.worldOrigin-p},true);
    car.body.setRotation({x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)},true);
    car.body.setLinvel({x:0,y:0,z:0},true);
    advance(car,1,brake);
    assert.equal(car.groundedWheels,4);assert.equal(car.recoveryCount,0);
    car.body.setLinvel({x:-Math.sin(heading)*18,y:0,z:-Math.cos(heading)*18},true);
    advance(car,2,neutral);
    assert.ok(car.progress>t.start&&car.progress<t.end);
    assert.equal(car.groundedWheels,4);assert.equal(car.telemetry.offroad,false);
    assert.equal(car.recoveryCount,0);assert.equal(car.facilityContact,false);
    assert.equal(car.tunnelColliderCount,tunnelChunkIndices(car.progress).length);
    assert.notEqual(car.worldOrigin,0);
    const remote=t.end+250;
    car.body.setTranslation({x:roadX(remote,offset),y:.75,z:car.worldOrigin-remote},true);
    car.body.setLinvel({x:0,y:0,z:0},true);advance(car,.2,brake);
    assert.equal(car.tunnelColliderCount,0);
  });
});


test('opposite service road and forecourt support the car, with direction-preserving recovery',()=>withCar(car=>{
  const id=.5;
  for(const d of [-100,0,120,280,420]){
    const p=stationProgress(id,d),section=oppositeServiceSection(p)!;
    car.body.setTranslation({x:roadX(p,section.center),y:.65,z:car.worldOrigin-p},true);
    car.body.setRotation({x:0,y:Math.sin((Math.PI-Math.atan(roadSlope(p)))/2),z:0,w:Math.cos((Math.PI-Math.atan(roadSlope(p)))/2)},true);
    car.body.setLinvel({x:0,y:0,z:0},true);
    advance(car,.25);
    assert.equal(car.recoveryCount,0);assert.equal(car.telemetry.offroad,false);assert.equal(car.guardrailContact,false);
    assertGuardrailCount(car,car.progress);
  }
  const p=stationProgress(id,125);
  car.body.setTranslation({x:roadX(p,stationWorldOffset(id,60)),y:.65,z:car.worldOrigin-p},true);
  car.body.setLinvel({x:0,y:0,z:0},true);
  advance(car,.25);assert.equal(car.recoveryCount,0);assert.equal(car.telemetry.offroad,false);
  assert.ok(car.facilityColliderCount>0&&car.facilityColliderCount<=STATION_PAIR_MAX_SOLIDS);
  car.reset();assert.ok(Math.abs(roadOffset(car.body.translation().x,car.progress)-(OPPOSITE_CENTER-LANE_WIDTH))<1e-6);
}));

test('opposite-side fuel bay supports the actual parked-car refuelling transaction',()=>withCar(car=>{
  const bay=serviceArea(.5).bays[0];
  car.body.setTranslation({x:bay.x,y:.65,z:car.worldOrigin-bay.progress},true);
  car.body.setRotation({x:0,y:Math.sin(bay.yaw/2),z:0,w:Math.cos(bay.yaw/2)},true);
  car.body.setLinvel({x:0,y:0,z:0},true);
  assert.equal(car.selectGear('P',0),'ok');assert.equal(car.toggleIgnition(1),'ok');
  assert.equal(car.pumpAccess.bay?.id,bay.id);assert.equal(car.pumpAccess.status,'ready');
  car.setPumpOccupancy(b=>b.id===bay.id);assert.equal(car.refuelAtPump(5,bay.id),0);
  car.setPumpOccupancy(()=>false);assert.equal(car.refuelAtPump(5,bay.id),5);
}));

test('auxiliary lanes and both rural continuations support four grounded wheels without recovery',()=>{
  const r=ruralRoute(0),j=interchange(r);
  for(const [p,o] of [[r.exit+160,ruralCenter(r.exit+160,r)],
    [j.exit-160,(eastEntryBand(j.exit-160,j)![0]+eastEntryBand(j.exit-160,j)![1])/2],
    [j.entry+160,(westBand(j.entry+160,j)![0]+westBand(j.entry+160,j)![1])/2],
    [j.exit-160,(westBand(j.exit-160,j)![0]+westBand(j.exit-160,j)![1])/2],
    [j.progress+200,WEST_COUNTRY],[j.progress+200,ruralCenter(j.progress+200,r)]] as const)withCar(car=>{
      car.body.setTranslation({x:roadX(p,o),y:.75,z:car.worldOrigin-p},true);
      car.body.setLinvel({x:0,y:0,z:0},true);advance(car,1);
      assert.equal(car.recoveryCount,0);assert.equal(car.groundedWheels,4);assert.equal(car.telemetry.offroad,false);
    });
});

test('B5 exit mouth supports a continuous drive out of either garage without recovery',()=>{
  for(const scenic of [false,true])withCar(car=>{
    const g=villageGarage(ruralRoute(0),scenic),p=garagePoint(g,77,0,garageFloor(5)+.75),yaw=-g.side*Math.PI/2;
    car.body.setTranslation({x:p.x,y:p.y,z:car.worldOrigin-p.progress},true);
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    car.body.setLinvel({x:0,y:0,z:0},true);advance(car,1,brake);
    assert.equal(car.groundedWheels,4);assert.equal(car.recoveryCount,0);
    car.body.setLinvel({x:g.side*4,y:0,z:0},true);advance(car,1.8,neutral);
    assert.ok((car.body.translation().x-g.x)*g.side>80);
    assert.equal(car.groundedWheels,4);assert.equal(car.recoveryCount,0);assert.equal(car.facilityContact,false);
  });
});
test('B5 exit suspension remains supported underground, on the ascent and at the surface ramp',()=>withCar(car=>{
  const r=ruralRoute(0),l=garageExitLayout(r),path=garageExitPath(r,false);
  for(const s of [l.join+20,l.join+140,l.portal-70,l.portal-10,l.portal+70,l.parallel+100]){
    const i=path.findIndex(p=>p.progress===s),p=path[i],a=path[i-1],b=path[i+1];
    const yaw=-Math.atan2(b.x-a.x,b.progress-a.progress);
    car.body.setTranslation({x:p.x,y:p.y+.75,z:car.worldOrigin-p.progress},true);
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    car.body.setLinvel({x:0,y:0,z:0},true);car.body.setAngvel({x:0,y:0,z:0},true);advance(car,1,brake);
    assert.equal(car.recoveryCount,0);assert.equal(car.groundedWheels,4);
    assert.ok(Math.abs(car.body.translation().y-p.y-.65)<.5,`height at ${s}`);
    assert.equal(car.telemetry.offroad,false);
  }
}));

test('bus chassis uses shared suspension and open doors override accelerator',()=>{
  const bus=new Car(90,'bus');
  try {advance(bus,1);assert.equal(bus.groundedWheels,4);assert.equal(bus.profile.halfLength,6);bus.doorsHeld=true;advance(bus,2,gas);assert.ok(bus.telemetry.speed<1);bus.doorsHeld=false;advance(bus,3,gas);assert.ok(bus.telemetry.speed>5);}
  finally {bus.dispose();}
});

test('party tunnel wall contacts do not obstruct either branch or the portal transition',()=>{
  const r=ruralRoute(0),l=garageExitLayout(r);
  for(const scenic of [false,true])withCar(car=>{
    const path=garageExitPath(r,scenic);
    const samples=path.map((p,i)=>({p,i})).filter(({p,i})=>i>0&&i<path.length-1&&(
      p.progress<l.join&&i%20===0||p.progress>=l.join&&p.progress<l.portal+6&&(p.progress%30===0||Math.abs(p.progress-l.portal)<=4)));
    for(const {p,i} of samples){
      const a=path[i-1],b=path[i+1],yaw=-Math.atan2(b.x-a.x,b.progress-a.progress);
      car.body.setTranslation({x:p.x,y:p.y+.75,z:car.worldOrigin-p.progress},true);
      car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
      car.body.setLinvel({x:0,y:0,z:0},true);car.body.setAngvel({x:0,y:0,z:0},true);
      for(let j=0;j<Math.round(.5/STEP);j++){car.step(brake);assert.equal(car.facilityContact,false,`wall at ${p.progress}`);}
      assert.equal(car.recoveryCount,0);assert.equal(car.groundedWheels,4);
    }
  });
});


test('city streets beyond the old terrain edge support the car and prevent recovery',()=>{
  for(const side of [-1,1] as const)withCar(car=>{
    const c=city(0,side),x=side===1?c.columns[2]:c.columns[1],p=c.progress-45;
    car.body.setTranslation({x:x+2.35,y:.75,z:car.worldOrigin-p},true);
    car.body.setLinvel({x:0,y:0,z:0},true);advance(car,1);
    assert.equal(car.recoveryCount,0);assert.equal(car.groundedWheels,4);assert.equal(car.telemetry.offroad,false);
    advance(car,1,{...gas,throttle:.3});assert.equal(car.recoveryCount,0);assert.equal(car.telemetry.offroad,false);
  });
});
test('city building walls have solid collision geometry',()=>withCar(car=>{
  const c=city(0,1),b=cityBoxes(c).find(b=>b.solid&&b.id.includes(':tower:'))!;
  const p=b.progress-b.length/2-5;
  car.body.setTranslation({x:b.x,y:.75,z:car.worldOrigin-p},true);
  car.body.setLinvel({x:0,y:0,z:-5},true);advance(car,1.3,neutral);
  assert.ok(car.progress<b.progress-b.length/2+1);assert.equal(car.recoveryCount,0);
}));

test('city bus spawns and recovers at its designated stop with ground support',()=>{
  for(const side of [-1,1] as const){
    const stop=cityBusRoute(0,side).stops[0],bus=new Car(90,'bus',stop);
    try{advance(bus,1,brake);assert.equal(bus.groundedWheels,4);const p=bus.body.translation(),q=bus.body.rotation();
      assert.ok(atCityBusStop({x:p.x,progress:bus.progress,y:p.y,yaw:Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),speed:bus.telemetry.speed/3.6},stop));
      bus.reset();assert.ok(Math.abs(bus.progress-stop.progress)<.01);assert.ok(Math.abs(bus.body.translation().x-stop.x)<.01);
    }finally{bus.dispose();}
  }
});

test('double-decker uses taller physical chassis and retains the city-stop door interlock',()=>{
  const stop=cityBusRoute(0,1).stops[0],bus=new Car(90,'bus',stop,true);
  try{advance(bus,1,brake);assert.equal(bus.groundedWheels,4);assert.equal(bus.profile.doubleDecker,true);
    const p=bus.body.translation(),q=bus.body.rotation();
    assert.ok(atCityBusStop({x:p.x,progress:bus.progress,y:p.y,yaw:Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),speed:bus.telemetry.speed/3.6},stop));
    bus.doorsHeld=true;advance(bus,2,gas);assert.ok(bus.telemetry.speed<1);
    bus.doorsHeld=false;advance(bus,2,gas);assert.ok(bus.telemetry.speed>2);
    bus.reset();assert.ok(Math.abs(bus.progress-stop.progress)<.01);
  }finally{bus.dispose();}
});
