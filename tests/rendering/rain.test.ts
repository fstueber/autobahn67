import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DrivingRain } from '../../src/rendering/rain.ts';

test('rain uses one bounded reusable buffer, adapts draw range and stops when dt is zero', () => {
  const scene = new THREE.Scene(), rain = new DrivingRain(scene), camera = new THREE.PerspectiveCamera();
  const geometry = rain.mesh.geometry, position = geometry.getAttribute('position');
  assert.equal(scene.children.length, 1); assert.equal(position.count, 960); assert.equal(rain.mesh.visible, false);
  const initial = Array.from(position.array);
  camera.position.set(2,3,4);
  rain.update(camera, 0, .65, false, 100);
  assert.deepEqual(Array.from(position.array), initial);
  assert.equal(geometry.drawRange.count, 624);
  assert.deepEqual(rain.mesh.position.toArray(), [2,3,4]);
  for (let i=0; i<500; i++) rain.update(camera, .05, 1, true, 190);
  assert.equal(geometry.getAttribute('position'), position); assert.equal(scene.children.length, 1);
  assert.equal(geometry.drawRange.count, 960); assert.ok(Array.from(position.array).every(Number.isFinite));
  assert.notDeepEqual(Array.from(position.array), initial);
  const paused = Array.from(position.array); rain.update(camera, 0, 1, true, 0);
  assert.deepEqual(Array.from(position.array), paused);
});
