import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DrivingMirrors } from '../../src/rendering/mirrors.ts';

// Use the real Three.js camera, material and render-target classes, with a fake
// renderer to verify pass order and state restoration without a WebGL context.
test('mirrors render backward into separate targets, composite reflected views and restore state', () => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const frames = new Map<string, { hidden: boolean; classList: Set<string>; querySelector: () => unknown }>();
  for (const [id, left] of [['rear', 200], ['left', 30], ['right', 460]] as const) {
    const classes = new Set<string>();
    frames.set(`mirror-${id}`, { hidden: false, classList: classes, querySelector: () => ({ getBoundingClientRect: () => ({ left, top: 30, width: 100, height: 30 }) }) });
  }
  // Set provides add/delete; the browser implementation names delete "remove".
  for (const frame of frames.values()) Object.assign(frame.classList, { remove: (name: string) => frame.classList.delete(name) });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { getElementById: (id: string) => frames.get(id) } });
  const viewport = new THREE.Vector4(0, 0, 600, 320);
  let target: THREE.WebGLRenderTarget | null = null;
  const passes: { scene: THREE.Scene; target: THREE.WebGLRenderTarget | null; direction: THREE.Vector3; viewport: THREE.Vector4; clear: boolean }[] = [];
  const fake = {
    autoClear: true,
    getRenderTarget: () => target,
    setRenderTarget: (value: THREE.WebGLRenderTarget | null) => { target = value; },
    getViewport: (out: THREE.Vector4) => out.copy(viewport),
    setViewport: (x: number | THREE.Vector4, y?: number, w?: number, h?: number) => {
      if (x instanceof THREE.Vector4) viewport.copy(x); else viewport.set(x, y!, w!, h!);
    },
    render: (scene: THREE.Scene, camera: THREE.Camera) => {
      passes.push({ scene, target, direction: camera.getWorldDirection(new THREE.Vector3()), viewport: viewport.clone(), clear: fake.autoClear });
    }
  };
  try {
    const host = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 320 }) } as unknown as HTMLElement;
    const mirrors = new DrivingMirrors(host, fake as unknown as THREE.WebGLRenderer);
    const world = new THREE.Scene(), fog = new THREE.Fog(0xaabbcc, 220, 780); world.fog = fog;
    mirrors.layout(1);
    mirrors.update(world, new THREE.Vector3(2, 1, -3), 0, 1, 0);
    assert.equal(passes.length, 3);
    assert.equal(new Set(passes.map(p => p.target)).size, 3);
    assert.ok(passes.every(p => p.target && p.scene === world && p.direction.z > 0 && p.clear));
    assert.ok(Math.abs(passes[0].direction.x) < 1e-9 && passes[1].direction.x < 0 && passes[2].direction.x > 0);
    assert.equal(world.fog, fog); assert.equal(target, null); assert.equal(fake.autoClear, true);
    mirrors.composite();
    assert.equal(passes.length, 6);
    assert.ok(passes.slice(3).every(p => !p.target && !p.clear && p.viewport.y === 260));
    const mesh = passes[3].scene.children[0] as THREE.Mesh;
    const uv = mesh.geometry.getAttribute('uv'), positions = mesh.geometry.getAttribute('position');
    for (let i = 0; i < uv.count; i++) assert.equal(uv.getX(i), positions.getX(i) < 0 ? 1 : 0);
    assert.deepEqual(viewport.toArray(), [0,0,600,320]); assert.equal(fake.autoClear, true);
    passes.length = 0;
    mirrors.update(world, new THREE.Vector3(), 0, 1, .001); assert.equal(passes.length, 0);
    mirrors.setQuality('off'); mirrors.update(world, new THREE.Vector3(), 0, 1, 1); mirrors.composite();
    assert.equal(passes.length, 0); assert.ok([...frames.values()].every(frame => frame.hidden));
    mirrors.dispose();
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
