import { roadChunkWindow } from '../src/core/scenery.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK_LENGTH, gridPositions, roadsideSign, seededRandom } from '../src/core/scenery.ts';

test('delineators stay on a global grid across positive and negative chunk boundaries', () => {
  const actual = [-2,-1,0,1,2].flatMap(i => gridPositions(i * CHUNK_LENGTH, (i + 1) * CHUNK_LENGTH, 50));
  assert.deepEqual(actual, gridPositions(-320, 480, 50));
  assert.equal(new Set(actual).size, actual.length);
  assert.ok(actual.every(s => s % 50 === 0));
});
test('grid excludes the end point and rejects invalid inputs', () => {
  assert.deepEqual(gridPositions(0, 100, 50), [0,50]);
  assert.deepEqual(gridPositions(100, 100, 50), []);
  assert.throws(() => gridPositions(0, 100, 0), RangeError);
});
test('decorative signs alternate every five chunks including behind the origin', () => {
  assert.equal(roadsideSign(-10), 'direction');
  assert.equal(roadsideSign(-5), 'motorway');
  assert.equal(roadsideSign(0), 'direction');
  assert.equal(roadsideSign(1), undefined);
  assert.equal(roadsideSign(5), 'motorway');
});
test('scenery random sequences are repeatable and vary by seed', () => {
  const seq = (seed: number) => { const rng = seededRandom(seed); return Array.from({length: 32}, () => rng()); };
  assert.deepEqual(seq(-12), seq(-12));
  assert.notDeepEqual(seq(-12), seq(-11));
  assert.ok(seq(12).every(n => n >= 0 && n < 1));
});

test('opposite driving streams the same bounded number of road chunks toward negative progress',()=>{
  for(const progress of [-10000,-160,-.1,0,160,2280,1e6]){
    const a=roadChunkWindow(progress,1),b=roadChunkWindow(progress,-1);
    assert.equal(a.last-a.first+1,8);assert.equal(b.last-b.first+1,8);
    assert.equal(a.first-b.first,3);assert.equal(a.last-b.last,3);
  }
});
