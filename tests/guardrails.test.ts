import { westOpening, eastOpening } from '../src/core/interchange.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OPPOSITE_CENTER, ROAD_HALF } from '../src/core/driving.ts';
import { ruralOpening, ruralRoute } from '../src/core/rural-road.ts';
import { separatedAt, oppositeSeparatedAt, oppositeOuterRailOffset } from '../src/core/road-network.ts';
import { CHUNK_LENGTH } from '../src/core/scenery.ts';
import { GUARDRAIL_OFFSETS, GUARDRAIL_HEIGHT, GUARDRAIL_MAX_COLLIDERS, GUARDRAIL_OVERLAP, ROAD_SAMPLE, guardrailSegment, guardrailSpans, guardrailWindow, roadX } from '../src/core/guardrails.ts';

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('three guardrails bound both carriageways and the median', () => {
  const [median, right, left] = GUARDRAIL_OFFSETS;
  assert.ok(median < -ROAD_HALF && median > OPPOSITE_CENTER + ROAD_HALF);
  assert.ok(right > ROAD_HALF + 3);
  assert.ok(left < OPPOSITE_CENTER - ROAD_HALF);
  assert.equal(CHUNK_LENGTH % ROAD_SAMPLE, 0);
});

test('solid rail segments align with rendered curve samples and cover from ground to rail top', () => {
  for (const index of [-513, -40, -1, 0, 39, 40, 333, 5000]) for (const offset of GUARDRAIL_OFFSETS) {
    const origin = 2048;
    const p = guardrailSegment(index, offset, origin);
    const length = p.halfLength - GUARDRAIL_OVERLAP;
    near(p.x + Math.sin(p.yaw) * length, roadX(index * ROAD_SAMPLE, offset));
    near(p.x - Math.sin(p.yaw) * length, roadX((index + 1) * ROAD_SAMPLE, offset));
    near(p.z + Math.cos(p.yaw) * length, origin - index * ROAD_SAMPLE);
    near(p.z - Math.cos(p.yaw) * length, origin - (index + 1) * ROAD_SAMPLE);
    near(p.y - p.halfHeight, 0);
    near(p.y + p.halfHeight, GUARDRAIL_HEIGHT);
  }
});

test('adjacent segments overlap through curves and chunk seams', () => {
  for (let i = -1000; i < 1000; i++) for (const offset of GUARDRAIL_OFFSETS) {
    const a = guardrailSegment(i, offset, 0), b = guardrailSegment(i + 1, offset, 0);
    const x = roadX((i + 1) * ROAD_SAMPLE, offset), z = -(i + 1) * ROAD_SAMPLE;
    // A small rectangle around the common endpoint is inside both solid cuboids.
    for (const dx of [-.03, .03]) for (const dz of [-.03, .03]) for (const p of [a, b]) {
      const px = x + dx - p.x, pz = z + dz - p.z;
      assert.ok(Math.abs(Math.cos(p.yaw) * px - Math.sin(p.yaw) * pz) < p.halfWidth);
      assert.ok(Math.abs(Math.sin(p.yaw) * px + Math.cos(p.yaw) * pz) < p.halfLength);
    }
  }
});

test('streaming stays bounded in either direction and includes the current segment', () => {
  for (const progress of [-100000, -160.01, -.01, 0, 3.99, 4, 159.99, 160, 1e6]) {
    const { first, last } = guardrailWindow(progress);
    const current = Math.floor(progress / ROAD_SAMPLE);
    assert.ok(first < current && last > current);
    const count = Array.from({length: last - first + 1}, (_, i) => guardrailSpans(first + i).length).reduce((a,b) => a+b, 0);
    assert.ok(count <= GUARDRAIL_MAX_COLLIDERS && count >= (last-first+1));
  }
});

test('rural ramp windows remove only the affected outer motorway rails and retain the collider budget', () => {
  for (const id of [-3, -1, 0, 1, 2]) {
    const r = ruralRoute(id);
    for (const center of [r.exit, r.merge]) {
      for (let progress = center - 220; progress <= center + 220; progress += ROAD_SAMPLE) {
        const { first, last } = guardrailWindow(progress);
        let count = 0, expected = 0;
        for (let i = first; i <= last; i++) {
          const start = i * ROAD_SAMPLE, end = start + ROAD_SAMPLE;
          const opening = ruralOpening(start) || ruralOpening(end) || eastOpening(start) || eastOpening(end);
          const west = westOpening(start) || westOpening(end);
          const spans = guardrailSpans(i);
          const [median, outer, opposite] = GUARDRAIL_OFFSETS;
          assert.ok(spans.some(s => s.left === median && s.right === median));
          assert.equal(spans.some(s => s.left === oppositeOuterRailOffset(start) && s.right === oppositeOuterRailOffset(end)), !west);
          if (opening) assert.ok(!spans.some(s => s.left === outer && s.right === outer));
          expected += 3 - Number(opening) - Number(west) + 2 * Number(separatedAt(start) && separatedAt(end)) + 2 * Number(oppositeSeparatedAt(start) && oppositeSeparatedAt(end));
          count += spans.length;
        }
        assert.equal(count, expected, `guardrails at ${progress} m`);
        assert.ok(count <= GUARDRAIL_MAX_COLLIDERS);
      }
    }
  }
  const { first, last } = guardrailWindow(10000);
  let count = 0;
  for (let i = first; i <= last; i++) count += guardrailSpans(i).length;
  assert.equal(count, 81, 'regression: paired rural merge/exit window at 10 km');
});

test('floating origin shifts only local Z, not the barrier alignment', () => {
  for (const offset of GUARDRAIL_OFFSETS) {
    const a = guardrailSegment(513, offset, 0), b = guardrailSegment(513, offset, 2048);
    assert.deepEqual(b, { ...a, z: a.z + 2048 });
  }
});

// Physics impact fixtures must remain on solid barriers, not auxiliary lanes.
test('realistic auxiliary lanes open former impact sites while replacement sites have solid rails', () => {
  for (const [progress, missing] of [[160, [GUARDRAIL_OFFSETS[1], GUARDRAIL_OFFSETS[2]]],
    [2049, [GUARDRAIL_OFFSETS[1], GUARDRAIL_OFFSETS[2]]]] as const) {
    const index = Math.floor(progress / ROAD_SAMPLE);
    for (let i = index - 3; i <= index + 3; i++) {
      const spans = guardrailSpans(i);
      for (const rail of GUARDRAIL_OFFSETS) {
        assert.equal(spans.some(span => span.left === rail && span.right === rail),
          !missing.some(offset => offset === rail), `rail ${rail} at sample ${i}`);
      }
    }
  }
  for (const progress of [0, 480, 4161, -640]) {
    const index = Math.floor(progress / ROAD_SAMPLE);
    for (let i = index - 3; i <= index + 3; i++) {
      const spans = guardrailSpans(i);
      for (const rail of GUARDRAIL_OFFSETS) {
        assert.ok(spans.some(span => span.left === rail && span.right === rail),
          `continuous rail ${rail} at sample ${i}`);
      }
    }
  }
});
