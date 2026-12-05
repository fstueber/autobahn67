import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rainSheltered, rainSheltersNear, roofBlocksStreak } from '../src/core/rain-shelter.ts';
import { serviceArea, serviceAreaRoofs } from '../src/core/service-area.ts';
import { WindscreenState } from '../src/core/wipers.ts';
import { wetAudioMix } from '../src/core/wet-road.ts';
import { roadX } from '../src/core/guardrails.ts';

const point = (roof: ReturnType<typeof serviceAreaRoofs>[number], u: number, v: number, y = 1.4) => ({
  x: roof.x + Math.cos(roof.yaw)*u + Math.sin(roof.yaw)*v,
  progress: roof.progress + Math.sin(roof.yaw)*u - Math.cos(roof.yaw)*v, y,
});

test('actual canopy and garage roof boxes shelter all fuel and repair bays on curved roads', () => {
  for (let id = -20; id <= 20; id+=.5) {
    const area = serviceArea(id);
    for (const roof of serviceAreaRoofs(id)) assert.deepEqual(area.boxes.find(b => b.id === roof.id), roof);
    for (const bay of [...area.bays, ...area.repairBays]) {
      assert.ok(rainSheltered(rainSheltersNear(bay.progress), { x: bay.x, progress: bay.progress, y: 1.4 }), bay.id);
      assert.ok(!rainSheltered(rainSheltersNear(bay.progress), { x: roadX(bay.progress, 30), progress: bay.progress, y: 1.4 }), bay.id);
    }
  }
});
test('rotated roof edges distinguish shelter from adjacent pavement and above-roof rain', () => {
  for (const box of serviceAreaRoofs(7)) {
    const roofs = rainSheltersNear(box.progress);
    const roof = roofs.find(r => r.progress === box.progress && r.x === box.x)!;
    for (const sign of [-1,1]) {
      assert.ok(rainSheltered([roof], point(box, sign*(box.width/2-.01), 0)));
      assert.ok(!rainSheltered([roof], point(box, sign*(box.width/2+.01), 0)));
      assert.ok(rainSheltered([roof], point(box, 0, sign*(box.length/2-.01))));
      assert.ok(!rainSheltered([roof], point(box, 0, sign*(box.length/2+.01))));
    }
    assert.ok(!rainSheltered([roof], point(box, 0, 0, roof.top+.01)));
  }
  assert.deepEqual(rainSheltersNear(0), []);
});
test('streaks crossing a roof edge or top are suppressed, outside and above remain visible', () => {
  const box = serviceAreaRoofs(0)[0];
  const roof = rainSheltersNear(box.progress)[0];
  const w = box.width/2;
  assert.ok(roofBlocksStreak(roof, point(box, w-.1, 0), point(box, w+.1, 0)));
  assert.ok(roofBlocksStreak(roof, point(box, -w-.1, 0), point(box, w+.1, 0)));
  assert.ok(roofBlocksStreak(roof, point(box, 0, 0, roof.top-.1), point(box, 0, 0, roof.top+.1)));
  assert.ok(!roofBlocksStreak(roof, point(box, w+.1, 0), point(box, w+.2, 0)));
  assert.ok(!roofBlocksStreak(roof, point(box, 0, 0, roof.top+.1), point(box, 0, 0, roof.top+.5)));
});
test('shelter stops new glass droplets and direct rain audio while wet tires remain audible', () => {
  const box = serviceAreaRoofs(0)[0], roofs = rainSheltersNear(box.progress), glass = new WindscreenState();
  const run = (p: ReturnType<typeof point>, seconds: number) => {
    const intensity = rainSheltered(roofs, p) ? 0 : 1;
    for (let i=0; i<seconds*60; i++) glass.step(1/60, intensity>0, 20, intensity);
    return wetAudioMix(intensity>0,20,false,intensity,1);
  };
  const outside = point(box, box.width/2+2, 0), inside = point(box, 0, 0);
  assert.ok(run(outside, 3).rain > 0); assert.ok(glass.drops.length > 0);
  const old = glass.drops.length;
  const sheltered = run(inside, 1); assert.ok(glass.drops.length <= old); assert.equal(sheltered.rain, 0); assert.ok(sheltered.tire > 0);
  run(inside, 3); assert.equal(glass.drops.length, 0);
  run(outside, 3); assert.ok(glass.drops.length > 0);
});
