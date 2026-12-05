import { motorwayTunnel } from '../../src/core/tunnel.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WetRoadEffects } from '../../src/rendering/wet-road.ts';
import { Traffic } from '../../src/traffic/traffic.ts';
import { MAX_WET_VEHICLES, MAX_SPRAY_PER_VEHICLE } from '../../src/core/wet-road.ts';

test('wet effects reuse two bounded batches, follow origin changes and clear on dry roads', () => {
  const scene = new THREE.Scene(), effects = new WetRoadEffects(scene);
  const vehicles = new Traffic().sample(0).map(v => ({ ...v, progress: 10, speed: 30 }));
  const positions = effects.spray.geometry.getAttribute('position');
  const matrix = new THREE.Matrix4(), after = new THREE.Matrix4();
  assert.equal(scene.children.length, 2); assert.equal(effects.spray.visible, false);
  effects.update(vehicles, 0, 0, .05, 1, true, true);
  assert.ok(effects.spray.visible && effects.reflections.visible);
  assert.ok(effects.spray.geometry.drawRange.count <= MAX_WET_VEHICLES * MAX_SPRAY_PER_VEHICLE);
  assert.ok(effects.reflections.count <= MAX_WET_VEHICLES * 4);
  effects.reflections.getMatrixAt(0, matrix);
  const z = positions.getZ(0);
  effects.update(vehicles, 0, 2048, 0, 1, true, true);
  effects.reflections.getMatrixAt(0, after);
  assert.ok(Math.abs(after.elements[14] - matrix.elements[14] - 2048) < .001);
  assert.ok(Math.abs(positions.getZ(0) - z - 2048) < .001);
  const high = effects.spray.geometry.drawRange.count;
  effects.update(vehicles, 0, 2048, 0, .4, false, true);
  assert.ok(effects.spray.geometry.drawRange.count < high);
  effects.update(vehicles, 0, 2048, 0, 1, false, false);
  assert.equal(effects.spray.visible, false); assert.equal(effects.reflections.count, 0);
  assert.equal(effects.spray.geometry.getAttribute('position'), positions);
  assert.equal(scene.children.length, 2);
});


test('partially dry asphalt retains scaled spray and reflections', () => {
  const scene = new THREE.Scene(), effects = new WetRoadEffects(scene);
  const vehicles = new Traffic().sample(0).map(v => ({ ...v, progress: 10, speed: 30 }));
  effects.update(vehicles, 0, 0, .05, 1, true, true, 1, 1);
  const full = effects.spray.geometry.drawRange.count;
  effects.update(vehicles, 0, 0, .05, 1, true, true, 1, .25);
  assert.ok(effects.spray.visible && effects.reflections.visible);
  assert.ok(effects.spray.geometry.drawRange.count < full);
  effects.update(vehicles, 0, 0, .05, 1, true, false, 1, 0);
  assert.equal(effects.spray.visible, false); assert.equal(effects.reflections.count, 0);
});


test('dry tunnel interiors suppress road spray and reflections even in heavy rain',()=>{
  const scene=new THREE.Scene(),effects=new WetRoadEffects(scene);
  const t=motorwayTunnel(0),p=t.start+80;
  const vehicles=new Traffic().sample(0).map(v=>({...v,progress:p,speed:30}));
  effects.update(vehicles,p,0,.05,1,false,true,0,1);
  assert.equal(effects.spray.visible,false);assert.equal(effects.reflections.count,0);
  const outside=t.start-40;
  effects.update(vehicles.map(v=>({...v,progress:outside})),outside,0,.05,1,false,true,0,1);
  assert.ok(effects.spray.visible&&effects.reflections.visible);
});
