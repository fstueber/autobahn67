import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIRROR_IDS, MIRROR_POSES, MirrorScheduler, mirrorProfile, mirrorViewport, reflectedU } from '../src/core/mirrors.ts';
import type { MirrorId } from '../src/core/mirrors.ts';
import { parseSettings } from '../src/core/mobile.ts';

test('old settings migrate and explicit mirror preferences are validated', () => {
  assert.equal(parseSettings('{"quality":"low"}').mirrorQuality, 'auto');
  for (const value of ['off', 'auto', 'low', 'balanced', 'high']) assert.equal(parseSettings(JSON.stringify({mirrorQuality: value})).mirrorQuality, value);
  assert.equal(parseSettings('{"mirrorQuality":"invalid"}').mirrorQuality, 'auto');
});
test('automatic quality follows the main resolution and fixed profiles remain independent', () => {
  assert.equal(mirrorProfile('auto', .6), mirrorProfile('low', 1));
  assert.equal(mirrorProfile('auto', .85), mirrorProfile('balanced', 1));
  assert.equal(mirrorProfile('auto', 1), mirrorProfile('balanced', 1));
  assert.equal(mirrorProfile('high', .6), mirrorProfile('high', 1));
  assert.equal(mirrorProfile('off', 1).rearHz, 0);
});
test('mirror aperture conversion uses bottom-left CSS pixels and host-relative coordinates', () => {
  assert.deepEqual(mirrorViewport({left: 120,top: 35,width: 140,height: 38}, {left: 20,top: 15,width: 600,height: 300}), {x:100,y:242,width:140,height:38});
  assert.deepEqual(mirrorViewport({left: 2.4,top: 2.6,width: 7.9,height: 9.1}, {left: 0,top: 0,width: 20,height: 20}), {x:2,y:8,width:8,height:9});
});
test('hidden, invalid and out-of-bounds apertures never render', () => {
  const host = {left:0,top:0,width:100,height:100};
  for (const r of [{left:1,top:1,width:0,height:10}, {left:-1,top:0,width:10,height:10}, {left:90,top:90,width:11,height:11}, {left:NaN,top:0,width:10,height:10}]) assert.equal(mirrorViewport(r, host), null);
});
test('rear and exterior camera poses use symmetric outward-facing directions and horizontal reflection', () => {
  assert.equal(MIRROR_POSES.rear.outward, 0);
  assert.equal(MIRROR_POSES.left.x, -MIRROR_POSES.right.x);
  assert.equal(MIRROR_POSES.left.outward, -MIRROR_POSES.right.outward);
  for (const u of [0,.2,.5,1]) assert.ok(Math.abs(reflectedU(reflectedU(u))-u) < 1e-10);
  assert.equal(reflectedU(0),1); assert.equal(reflectedU(1),0);
});
test('scheduler refreshes all views only when forced, and honors disabled views', () => {
  const s = new MirrorScheduler(), p = mirrorProfile('balanced', 1);
  assert.deepEqual(s.due(0,p,MIRROR_IDS,true), MIRROR_IDS);
  for (const id of MIRROR_IDS) s.rendered(id,0);
  assert.deepEqual(s.due(.01,p,MIRROR_IDS), []);
  assert.deepEqual(s.due(.07,p,MIRROR_IDS), ['rear']);
  assert.deepEqual(s.due(2,mirrorProfile('off',1),MIRROR_IDS,true), []);
  s.invalidate(); assert.deepEqual(s.due(2,p,['right'],true), ['right']);
});
test('scheduling never spends more than one extra world pass per frame and does not starve side mirrors', () => {
  for (const quality of ['low','balanced','high'] as const) {
    const s = new MirrorScheduler(), profile = mirrorProfile(quality,1);
    const count: Record<MirrorId,number> = {rear:0,left:0,right:0};
    for (let i=0;i<600;i++) {
      const now=i/60, due=s.due(now,profile,MIRROR_IDS);
      assert.ok(due.length<=1);
      for (const id of due) {count[id]++;s.rendered(id,now);}
    }
    assert.ok(count.rear>50 && count.left>40 && count.right>40);
    assert.ok(Math.abs(count.left-count.right)<=1);
    assert.ok(count.rear<=10*profile.rearHz+1 && count.left<=10*profile.sideHz+1 && count.right<=10*profile.sideHz+1);
  }
});
test('a time discontinuity or explicit invalidation makes cached views eligible again', () => {
  const s=new MirrorScheduler(), p=mirrorProfile('low',1);
  for(const id of MIRROR_IDS)s.rendered(id,100);
  assert.equal(s.due(101,p,[]).length,0);
  assert.equal(s.due(0,p,MIRROR_IDS).length,1);
  s.invalidate(); assert.deepEqual(s.due(0,p,MIRROR_IDS,true),MIRROR_IDS);
});
