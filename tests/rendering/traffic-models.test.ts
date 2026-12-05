import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TrafficModels } from '../../src/rendering/traffic-models.ts';
import { Traffic, MAX_SCENE_TRAFFIC, trafficPose } from '../../src/traffic/traffic.ts';

// Instanced meshes can be inspected without a browser or WebGL context.
test('traffic renderer batches all vehicle types, reuses resources and clears old instances', () => {
  const scene = new THREE.Scene();
  const models = new TrafficModels(scene);
  const vehicles = new Traffic().sample(0);
  const batches = scene.children.filter((obj): obj is THREE.InstancedMesh => obj instanceof THREE.InstancedMesh);
  assert.equal(batches.length, 11);
  models.update(vehicles, 0);
  assert.ok(batches.every(batch => batch.count > 0 && batch.count <= batch.instanceMatrix.count));
  const first = new THREE.Matrix4(), moved = new THREE.Matrix4();
  const body = batches[0];
  body.getMatrixAt(0, first);
  const position = new THREE.Vector3().setFromMatrixPosition(first);
  const expected = trafficPose(vehicles[0], 0);
  // First vehicle can be a truck; the first painted part may be offset along Z.
  assert.ok(Math.abs(position.x - expected.x) < 8 && Math.abs(position.z - expected.z) < 8);
  models.update(vehicles, 2048);
  body.getMatrixAt(0, moved);
  assert.ok(Math.abs(moved.elements[14] - first.elements[14] - 2048) < .001);
  models.update(Array.from({ length: MAX_SCENE_TRAFFIC }, () => vehicles.find(v => v.kind === 'truck')!), 0);
  assert.ok(batches.every(batch => batch.count <= batch.instanceMatrix.count));
  models.update([], 0);
  assert.ok(batches.every(batch => batch.count === 0));
  assert.deepEqual(scene.children, batches);
});

test('braking brightens rear lights without allocating additional mesh batches', () => {
  const scene = new THREE.Scene();
  const models = new TrafficModels(scene);
  const vehicle = new Traffic().sample(0)[0];
  const rearLights = scene.children[6] as THREE.InstancedMesh;
  const idle = new THREE.Color(), active = new THREE.Color();
  models.update([{ ...vehicle, braking: false }], 0);
  rearLights.getColorAt(0, idle);
  models.update([{ ...vehicle, braking: true }], 0);
  rearLights.getColorAt(0, active);
  assert.ok(active.r > idle.r);
  assert.equal(active.getHex(), 0xff4032);
  assert.equal(scene.children.length, 11);
});


test('indicators illuminate only the selected side and blink without allocating meshes', () => {
  const scene = new THREE.Scene(), models = new TrafficModels(scene);
  const vehicle = new Traffic().sample(0).find(v => v.kind === 'sedan')!;
  const lamps = scene.children[9] as THREE.InstancedMesh;
  const color = new THREE.Color();
  models.update([{ ...vehicle, indicator: -1, indicatorOn: true }], 0);
  assert.equal(lamps.count, 4);
  for (let i=0;i<4;i++) { lamps.getColorAt(i,color); assert.equal(color.getHex(), i<2?0xffb020:0x704019); }
  models.update([{ ...vehicle, indicator: -1, indicatorOn: false }], 0);
  for (let i=0;i<4;i++) { lamps.getColorAt(i,color); assert.equal(color.getHex(),0x704019); }
  assert.equal(scene.children.length,11);
});

test('skid hazards flash both sides without adding mesh batches', () => {
  const scene = new THREE.Scene(), models = new TrafficModels(scene);
  const vehicle = new Traffic().sample(0).find(v => v.kind === 'sedan')!;
  const lamps = scene.children[9] as THREE.InstancedMesh;
  const color = new THREE.Color();
  models.update([{ ...vehicle, hazardOn: true }], 0);
  assert.equal(lamps.count, 4);
  for (let i=0;i<4;i++) { lamps.getColorAt(i,color); assert.equal(color.getHex(),0xffb020); }
  models.update([{ ...vehicle, hazardOn: false }], 0);
  for (let i=0;i<4;i++) { lamps.getColorAt(i,color); assert.equal(color.getHex(),0x704019); }
  assert.equal(scene.children.length,11);
});

test('tractor uses the shared batches, including larger wheels and functional brake lights', () => {
  const scene = new THREE.Scene(), models = new TrafficModels(scene);
  const base = new Traffic().sample(0).find(v => v.kind === 'sedan')!;
  const tractor = { ...base, kind:'tractor' as const, braking:true, poseYaw:Math.PI };
  const batches=scene.children as THREE.InstancedMesh[];
  models.update([tractor],0);
  assert.ok(batches.every(batch=>batch.count>0&&batch.count<=batch.instanceMatrix.count));
  const rear=new THREE.Color();batches[6].getColorAt(0,rear);assert.equal(rear.getHex(),0xff4032);
  models.update(Array.from({length:MAX_SCENE_TRAFFIC},()=>tractor),2048);
  assert.equal(batches.length,11);
  assert.ok(batches.every(batch=>batch.count<=batch.instanceMatrix.count));
});

test('garage traffic pitches the rendered vehicle to match a ramp without adding batches',()=>{
  const scene=new THREE.Scene(),models=new TrafficModels(scene);
  const vehicle=new Traffic().sample(0).find(v=>v.kind==='sedan')!;
  const batch=scene.children[0] as THREE.InstancedMesh;
  const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),position=new THREE.Vector3(),scale=new THREE.Vector3();
  const pitch=.15,yaw=.8;
  models.update([{...vehicle,groundY:-5,poseYaw:yaw,posePitch:pitch}],0);
  batch.getMatrixAt(0,matrix);matrix.decompose(position,rotation,scale);
  const expected=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));
  assert.ok(rotation.angleTo(expected)<.001);assert.equal(scene.children.length,11);
});
