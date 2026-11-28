import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wetAudioMix, wetTraffic, sprayCount, sprayPoint, MAX_WET_VEHICLES, MAX_SPRAY_PER_VEHICLE } from '../src/core/wet-road.ts';
import { Traffic } from '../src/traffic/traffic.ts';

test('dry roads silence both wet audio channels; rainfall remains audible at rest', () => {
  for (const speed of [0, 70, 190]) { const mix = wetAudioMix(false, speed, false); assert.equal(mix.rain, 0); assert.equal(mix.tire, 0); }
  const idle = wetAudioMix(true, 0, false), fast = wetAudioMix(true, 120, false);
  assert.ok(idle.rain > 0); assert.equal(idle.tire, 0);
  assert.ok(fast.rain > idle.rain && fast.tire > 0 && fast.tireCutoff > idle.tireCutoff);
  assert.equal(wetAudioMix(true, 100, true).tire, 0);
  assert.deepEqual(wetAudioMix(true, -100, false), wetAudioMix(true, 100, false));
  assert.ok(Object.values(wetAudioMix(true, NaN, false)).every(Number.isFinite));
});
test('wet traffic selection is deterministic, proximity limited and quality bounded', () => {
  const base = new Traffic().sample(0)[0];
  const fleet = Array.from({ length: 48 }, (_, i) => ({ ...base, progress: i * 3, id: String(i).padStart(2,'0') }));
  const high = wetTraffic(fleet, 0, 1), low = wetTraffic(fleet, 0, .4);
  assert.equal(high.length, MAX_WET_VEHICLES); assert.ok(low.length < high.length);
  assert.deepEqual(high, wetTraffic([...fleet].reverse(), 0, 1));
  assert.deepEqual(wetTraffic(fleet, -1000, 1), []);
  assert.deepEqual(wetTraffic(fleet, NaN, 1), []);
  assert.ok(wetTraffic(fleet, 0, NaN).length <= MAX_WET_VEHICLES);
});
test('spray budgets favor fast trucks and vanish at rest', () => {
  assert.equal(sprayCount(0, true, 1), 0); assert.equal(sprayCount(2, false, 1), 0);
  assert.equal(sprayCount(NaN, true, 1), 0);
  assert.ok(sprayCount(25, true, 1) > sprayCount(25, false, 1));
  assert.ok(sprayCount(25, true, 1) > sprayCount(10, true, 1));
  assert.ok(sprayCount(25, true, .4) < sprayCount(25, true, 1));
  assert.equal(sprayCount(10000, true, 1000), MAX_SPRAY_PER_VEHICLE);
});
test('analytic spray trails are deterministic, behind vehicles and bounded', () => {
  for (const truck of [true,false]) for (let i=0; i<MAX_SPRAY_PER_VEHICLE; i++) {
    const p = sprayPoint(i, 1.7, 32, truck);
    assert.deepEqual(p, sprayPoint(i, 1.7, 32, truck));
    assert.ok(p.z >= (truck ? 6.3 : 1.45) && p.z < 24);
    assert.ok(p.y >= .16 && p.y <= 1.5 && p.brightness >= .25 && p.brightness <= 1);
    assert.ok(Object.values(p).every(Number.isFinite));
  }
  assert.notDeepEqual(sprayPoint(0, 0, 30, true), sprayPoint(0, .2, 30, true));
});
