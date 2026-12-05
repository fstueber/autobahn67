import { tunnelWetnessFactor } from '../core/tunnel.ts';
import * as THREE from 'three';
import { MAX_SPRAY_PER_VEHICLE, MAX_WET_VEHICLES, sprayCount, sprayPoint, wetTraffic } from '../core/wet-road.ts';
import { trafficPose, VEHICLE_LENGTH, type TrafficVehicle } from '../traffic/traffic.ts';

/** Soft procedural alpha masks. No image assets, extra camera or render target. */
function softTexture(streak: boolean): THREE.DataTexture {
  const w = 32, h = 64, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + .5) / w * 2 - 1, v = (y + .5) / h * 2 - 1;
    const fade = streak ? Math.max(0, 1 - Math.abs(u)) ** 2 * Math.max(0, 1 - Math.abs(v)) * (.75 + .25 * Math.cos(y * 1.7)) : Math.max(0, 1 - Math.hypot(u, v)) ** 2;
    const i = (y * w + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = Math.round(255 * fade);
  }
  const texture = new THREE.DataTexture(data, w, h);
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearFilter; texture.needsUpdate = true;
  return texture;
}

/** Two bounded world-space batches, visible in forward and mirror cameras. */
export class WetRoadEffects {
  private readonly positions = new Float32Array(MAX_WET_VEHICLES * MAX_SPRAY_PER_VEHICLE * 3);
  private readonly colors = new Float32Array(this.positions.length);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly sprayMaterial = new THREE.PointsMaterial({ color: 0xbacbd4, map: softTexture(false), size: 1.55, transparent: true, opacity: .3, depthWrite: false, vertexColors: true });
  private readonly reflectionMaterial = new THREE.MeshBasicMaterial({ map: softTexture(true), transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  readonly spray = new THREE.Points(this.geometry, this.sprayMaterial);
  readonly reflections = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.reflectionMaterial, MAX_WET_VEHICLES * 4);
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private time = 0;
  constructor(scene: THREE.Scene) {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    this.spray.frustumCulled = this.reflections.frustumCulled = false;
    this.reflections.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.reflections.setColorAt(0, this.color.set(0xffffff));
    this.reflections.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    this.reflections.renderOrder = 1; this.spray.renderOrder = 2;
    scene.add(this.reflections, this.spray); this.clear();
  }
  clear(): void {
    this.spray.visible = this.reflections.visible = false;
    this.geometry.setDrawRange(0, 0); this.reflections.count = 0;
  }
  update(vehicles: readonly TrafficVehicle[], progress: number, origin: number, dt: number, scale: number, night: boolean, rain: boolean, darkness = Number(night), wetness = Number(rain)): void {
    if (!rain || wetness <= 0) { this.clear(); return; }
    this.time = (this.time + (Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0)) % 1000;
    this.sprayMaterial.opacity = (.38 - .16 * darkness) * wetness;
    this.reflectionMaterial.opacity = (.30 + .35 * darkness) * wetness;
    let points = 0; this.reflections.count = 0;
    for (const v of wetTraffic(vehicles, progress, scale)) {
      const { x, z, yaw } = trafficPose(v, origin), cos = Math.cos(yaw), sin = Math.sin(yaw), truck = v.kind === 'truck';
      // Stable phase varies by vehicle id, not by its position in the nearest list.
      let seed = 0; for (let i = 0; i < v.id.length; i++) seed = (Math.imul(seed, 31) + v.id.charCodeAt(i)) >>> 0;
      const localWetness=wetness*tunnelWetnessFactor(v.progress,v.offset,v.groundY??0);
      if(localWetness<=0)continue;
      const count = Math.round(localWetness * sprayCount(v.speed, truck, scale));
      for (let i = 0; i < count; i++) {
        const p = sprayPoint(i, this.time + (seed % 997) / 997, v.speed, truck);
        const k = points++ * 3;
        this.positions[k] = x + p.x * cos + p.z * sin; this.positions[k + 1] = p.y; this.positions[k + 2] = z - p.x * sin + p.z * cos;
        this.colors[k] = this.colors[k + 1] = this.colors[k + 2] = p.brightness;
      }
      // Light streaks under and beyond each lamp; road surface is y=.025.
      for (const front of [false, true]) for (const side of [-1, 1]) {
        const length = front ? 10 : v.braking ? 7 : 4.5;
        const localX = side * (truck ? 1 : .65);
        const localZ = (front ? -1 : 1) * (VEHICLE_LENGTH[v.kind] / 2 + length * .38);
        this.dummy.position.set(x + localX * cos + localZ * sin, .041, z - localX * sin + localZ * cos);
        this.dummy.rotation.set(0, yaw, 0); this.dummy.scale.set(front ? 1.05 : .72, 1, length); this.dummy.updateMatrix();
        const n = this.reflections.count++;
        this.reflections.setMatrixAt(n, this.dummy.matrix);
        this.reflections.setColorAt(n, this.color.set(front ? 0xffe7b4 : v.braking ? 0xff3026 : 0xb51c15));
      }
    }
    this.geometry.setDrawRange(0, points);
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.color.needsUpdate = true;
    this.reflections.instanceMatrix.needsUpdate = true;
    if (this.reflections.instanceColor) this.reflections.instanceColor.needsUpdate = true;
    this.spray.visible = points > 0; this.reflections.visible = this.reflections.count > 0;
  }
}
