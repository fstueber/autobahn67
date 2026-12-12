import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serviceArea, serviceAreaIds, fuelBayAt, STATION_MAX_SOLIDS } from '../src/core/service-area.ts';
import { roadOffset } from '../src/core/driving.ts';
import { guardrailSpans, ROAD_SAMPLE, roadX } from '../src/core/guardrails.ts';
import { junction, servicePavedRight, serviceSection, roadSurface, isForecourt, outsideRecoveryBounds, oppositeOuterRailOffset, FORECOURT_RIGHT, FORECOURT_START, FORECOURT_END } from '../src/core/road-network.ts';

const j = junction(0), s = j.serviceStart;
test('forecourt widens continuously, and its entrance and exit are paved', () => {
  assert.equal(servicePavedRight(s + FORECOURT_START), serviceSection(s)!.right);
  assert.equal(servicePavedRight(s + FORECOURT_END), serviceSection(s)!.right);
  assert.equal(servicePavedRight(s + 160), FORECOURT_RIGHT);
  for (let p = s; p <= j.serviceEnd; p += 1) {
    const right = servicePavedRight(p)!;
    assert.ok(Math.abs(right - servicePavedRight(p - .01)!) < .05);
    assert.equal(roadSurface(p, right), 'service');
    assert.equal(roadSurface(p, right + .1), 'grass');
    assert.equal(roadSurface(p, 30), 'service');
  }
  assert.equal(isForecourt(s + 160, 60), true);
  assert.equal(isForecourt(s + 160, 30), false);
});
test('the old branch rail cannot cross the forecourt access; outer rail follows widened road', () => {
  for (let p = s + 64; p < s + 256; p += ROAD_SAMPLE) {
    const a = guardrailSpans(p / ROAD_SAMPLE), b = guardrailSpans(p / ROAD_SAMPLE + 1);
    assert.equal(a[1].left, servicePavedRight(p)! + .5);
    assert.equal(a[1].right, b[1].left);
    if (p >= s + 88 && p <= s + 228) assert.ok(a.every(r => r.left < 33 || r.left > 74));
  }
});
test('recovery allows legitimate forecourt driving but still detects extreme excursions', () => {
  assert.equal(outsideRecoveryBounds(s + 160, 70), false);
  assert.equal(outsideRecoveryBounds(s + 160, 82), true);
  assert.equal(outsideRecoveryBounds(600, 50), true);
  assert.equal(outsideRecoveryBounds(s + 160, -46), false);
  assert.equal(outsideRecoveryBounds(s + 160, oppositeOuterRailOffset(s+160)-6), true);
});
test('station geometry is deterministic and all solid footprints are inside the pavement', () => {
  for (let id = -20; id <= 20; id+=.5) {
    const area = serviceArea(id);
    assert.deepEqual(area, serviceArea(id));
    assert.equal(new Set(area.boxes.map(b => b.id)).size, area.boxes.length);
    assert.ok(area.boxes.filter(b => b.solid).length <= STATION_MAX_SOLIDS);
    for (const b of area.boxes) {
      for (const dx of [-b.width/2,b.width/2]) for (const dz of [-b.length/2,b.length/2]) {
        const x = b.x + Math.cos(b.yaw)*dx + Math.sin(b.yaw)*dz;
        const progress = b.progress + Math.sin(b.yaw)*dx - Math.cos(b.yaw)*dz;
        assert.equal(roadSurface(progress, roadOffset(x, progress)), 'service', b.id);
      }
    }
  }
});
test('six stable fuel bays accept cars at the centre but not the islands or through lane', () => {
  for (const id of [-3,0,7]) {
    const area = serviceArea(id);
    assert.equal(area.bays.length, 6);
    for (const bay of area.bays) {
      assert.equal(fuelBayAt(bay.progress, bay.x)?.id, bay.id);
      assert.equal(fuelBayAt(bay.progress + 5, bay.x), undefined);
      assert.equal(fuelBayAt(bay.progress, roadX(bay.progress, 49)), undefined);
      assert.equal(fuelBayAt(bay.progress, roadX(bay.progress, 30)), undefined);
    }
  }
  assert.equal(fuelBayAt(0,0), undefined);
});
test('station lookup and half-open object ownership remain bounded across streaming chunks', () => {
  for (const id of [-100,0,100]) {
    const p = junction(id).serviceStart;
    assert.deepEqual(serviceAreaIds(p,p+320), [id,id+.5]);
    assert.deepEqual(serviceAreaIds(p-100,p), []);
    assert.deepEqual(serviceAreaIds(p+320,p+420), []);
    const boxes = [...serviceArea(id).boxes,...serviceArea(id+.5).boxes], first = Math.floor(p/160)*160;
    const sampled = [first,first+160,first+320].flatMap(start => serviceAreaIds(start,start+160).flatMap(i => serviceArea(i).boxes.filter(b => b.progress >= start && b.progress < start+160)));
    assert.deepEqual(sampled.map(b=>b.id).sort(), boxes.map(b=>b.id).sort());
  }
});
