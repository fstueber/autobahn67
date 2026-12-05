import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROAD_HALF, SHOULDER_WIDTH, OPPOSITE_CENTER } from '../src/core/driving.ts';
import { junction, junctionAt, serviceSection, servicePavedRight, roadSurface, networkSigns, separatedAt, oppositeOuterRailOffset, outerRailOffset, MAIN_RIGHT_RAIL, SERVICE_INTERVAL } from '../src/core/road-network.ts';
import { guardrailSpans, guardrailSegment, guardrailWindow, GUARDRAIL_MAX_COLLIDERS, GUARDRAIL_OFFSETS, ROAD_SAMPLE } from '../src/core/guardrails.ts';

const j = junction(0);
test('junctions repeat deterministically and do not overlap, including negative progress', () => {
  for (const id of [-100, -1, 0, 1, 200]) {
    const a = junction(id);
    assert.equal(junctionAt(a.exit)?.id, id);
    assert.equal(junctionAt(a.merge)?.id, id);
    assert.equal(junctionAt(a.exit - 1), undefined);
    assert.equal(junctionAt(a.merge + 1), undefined);
    assert.equal(junction(id+1).exit-a.exit, SERVICE_INTERVAL);
    assert.ok(a.merge < junction(id+1).exit);
    for (const n of [a.exit,a.serviceStart,a.serviceEnd,a.merge]) assert.ok(n % ROAD_SAMPLE === 0);
  }
  assert.equal(junctionAt(NaN), undefined);
});
test('exit and entry connect to the shoulder and transition smoothly', () => {
  for (const p of [j.exit,j.merge]) {
    const s = serviceSection(p)!;
    assert.equal(s.left, ROAD_HALF);
    assert.equal(s.right, ROAD_HALF + SHOULDER_WIDTH);
    assert.equal(outerRailOffset(p), MAIN_RIGHT_RAIL);
  }
  for (const p of [j.exit,j.serviceStart,j.serviceEnd,j.merge]) {
    const v = serviceSection(p)!.center;
    for (const d of [-.01,.01]) {
      const s = serviceSection(p+d);
      if(s) assert.ok(Math.abs(s.center-v) < 1e-8);
    }
  }
  for (let p=j.exit+1;p<=j.serviceStart;p++) assert.ok(serviceSection(p)!.center >= serviceSection(p-1)!.center);
  for (let p=j.serviceEnd+1;p<=j.merge;p++) assert.ok(serviceSection(p)!.center <= serviceSection(p-1)!.center);
});
test('road surface classification follows the paved ramp and service road', () => {
  for (let p=j.exit;p<=j.merge;p++) {
    const s=serviceSection(p)!;
    assert.notEqual(roadSurface(p,s.center),'grass');
    assert.equal(roadSurface(p,0),'motorway');
    assert.equal(roadSurface(p,OPPOSITE_CENTER),'opposite');
    assert.equal(roadSurface(p,servicePavedRight(p)!+1),'grass');
  }
  assert.equal(roadSurface(j.serviceStart+20,20),'grass');
  assert.equal(roadSurface(j.serviceStart+20,30),'service');
  assert.equal(roadSurface(j.merge+1,30),'grass');
});
test('guardrail openings have no old main rail; separated roads restore both inner barriers', () => {
  for (const p of [j.exit+72, j.merge-72]) {
    assert.equal(separatedAt(p),false);
    const rails=guardrailSpans(p/ROAD_SAMPLE);
    assert.equal(rails.length,3);
    assert.ok(rails[1].left > MAIN_RIGHT_RAIL+2);
    assert.ok(!rails.some(r=>r.left===MAIN_RIGHT_RAIL));
  }
  const p=j.serviceStart+40;
  const rails=guardrailSpans(p/ROAD_SAMPLE);
  assert.equal(rails.length,7);
  assert.equal(rails[3].left,MAIN_RIGHT_RAIL);
  assert.equal(rails[4].left,serviceSection(p)!.left-.5);
});
test('outer guardrail is continuous through ramps and supports rebasing', () => {
  for (let p=j.exit-ROAD_SAMPLE;p<=j.merge;p+=ROAD_SAMPLE) {
    const i=p/ROAD_SAMPLE,a=guardrailSpans(i),b=guardrailSpans(i+1);
    assert.equal(a[1].right,b[1].left);
    assert.equal(a[0].left,GUARDRAIL_OFFSETS[0]);
    assert.equal(a[2].left,oppositeOuterRailOffset(p));
    assert.equal(a[2].right,b[2].left);
    const g=guardrailSegment(i,a[1].left,0,a[1].right);
    const h=guardrailSegment(i,a[1].left,2048,a[1].right);
    assert.deepEqual(h,{...g,z:g.z+2048});
  }
});
test('all junction physics windows stay within the collider budget', () => {
  for(let p=j.exit-100;p<=j.merge+100;p+=4) {
    const w=guardrailWindow(p); let count=0;
    for(let i=w.first;i<=w.last;i++)count+=guardrailSpans(i).length;
    assert.ok(count<=GUARDRAIL_MAX_COLLIDERS && count>=123);
  }
});
test('signs are assigned to exactly one chunk and stand outside the road', () => {
  const signs=Array.from({length:12},(_,i)=>networkSigns(i*160,(i+1)*160)).flat();
  assert.deepEqual(signs.map(s=>s.kind),['exit','exit-now','service','merge']);
  for(const s of signs) assert.ok(s.offset>outerRailOffset(s.progress)+1);
  assert.deepEqual(signs,networkSigns(0,1920));
  assert.equal(networkSigns(j.exit-200,j.exit-199).length,1);
  assert.equal(networkSigns(j.exit-201,j.exit-200).length,0);
});
