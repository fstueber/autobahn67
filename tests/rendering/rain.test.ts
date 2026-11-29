import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DrivingRain } from '../../src/rendering/rain.ts';
import { rainSheltersNear, roofBlocksStreak } from '../../src/core/rain-shelter.ts';
import { serviceAreaRoofs } from '../../src/core/service-area.ts';

test('rain compacts visible streaks under real roofs, preserving outside rain and origin rebases', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), rain = new DrivingRain(scene);
  const roof = serviceAreaRoofs(0)[0], roofs = rainSheltersNear(roof.progress);
  camera.position.set(roof.x, 1.4, -roof.progress); camera.rotation.y = roof.yaw;
  const geometry = rain.mesh.geometry, attribute = geometry.getAttribute('position');
  rain.update(camera,0,1,false,0,0,1);
  assert.equal(geometry.drawRange.count,960);
  rain.update(camera,0,1,false,0,0,1,0,roofs);
  const count = geometry.drawRange.count;
  assert.ok(count > 0 && count < 960);
  for (let i=0; i<count; i+=2) {
    const point = (index: number) => {
      const p = new THREE.Vector3().fromBufferAttribute(attribute,index).applyQuaternion(camera.quaternion).add(camera.position);
      return { x:p.x, y:p.y, progress:-p.z };
    };
    assert.ok(roofs.every(r => !roofBlocksStreak(r,point(i),point(i+1))));
  }
  camera.position.z += 2048;
  rain.update(camera,0,1,false,0,0,1,2048,roofs);
  assert.equal(geometry.drawRange.count,count);
  rain.update(camera,0,1,false,0,0,1,2048,[]);
  assert.equal(geometry.drawRange.count,960);
  assert.equal(geometry.getAttribute('position'),attribute);
  assert.equal(scene.children.length,1);
});
