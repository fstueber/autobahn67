import * as THREE from 'three';
import { roofBlocksStreak, type RainPoint, type RainShelter } from '../core/rain-shelter.ts';
import { seededRandom } from '../core/scenery.ts';

/** A bounded camera-relative rain volume; one dynamic buffer and one draw call.
 * Advance only on active frames. No per-drop meshes, allocations or GPU readbacks.
 */
export class DrivingRain {
  private static readonly capacity = 480;
  private readonly random = seededRandom(917);
  private readonly positions = new Float32Array(DrivingRain.capacity * 6);
  private readonly visiblePositions = new Float32Array(DrivingRain.capacity * 6);
  private readonly head = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  private readonly a: RainPoint = { x: 0, y: 0, progress: 0 };
  private readonly b: RainPoint = { x: 0, y: 0, progress: 0 };
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.LineBasicMaterial({ color: 0xc4d7e5, transparent: true, opacity: .34, depthWrite: false });
  readonly mesh: THREE.LineSegments;
  constructor(scene: THREE.Scene) {
    const attribute = new THREE.BufferAttribute(this.visiblePositions, 3);
    attribute.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', attribute);
    for (let i = 0; i < DrivingRain.capacity; i++) this.reset(i * 6, true);
    this.mesh = new THREE.LineSegments(this.geometry, this.material);
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  private reset(i: number, initial: boolean): void {
    this.positions[i] = (this.random() - .5) * 38;
    this.positions[i + 1] = initial ? this.random() * 22 - 11 : 11;
    this.positions[i + 2] = -1 - this.random() * 29;
    this.tail(i);
  }
  private tail(i: number): void {
    this.positions[i + 3] = this.positions[i] + .055;
    this.positions[i + 4] = this.positions[i + 1] + .52;
    this.positions[i + 5] = this.positions[i + 2] - .15;
  }
  update(camera: THREE.Camera, dt: number, scale: number, night: boolean, speedKmh: number, darkness = Number(night), intensity = 1, worldOrigin = 0, roofs: readonly RainShelter[] = []): void {
    this.mesh.position.copy(camera.position); this.mesh.quaternion.copy(camera.quaternion);
    this.material.opacity = (.34 - .16 * darkness) * Math.sqrt(intensity);
    const count = Math.round(intensity * DrivingRain.capacity * Math.max(.4, Math.min(1, scale)));
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, .1)) : 0;
    const forward = Math.max(0, Math.min(190, speedKmh)) / 3.6;
    if (step) for (let i = 0; i < this.positions.length; i += 6) {
      this.positions[i] -= 1.3 * step;
      this.positions[i + 1] -= 15 * step;
      this.positions[i + 2] += (3 + forward * .5) * step;
      if (this.positions[i + 1] < -11 || this.positions[i + 2] > -.8 || this.positions[i] < -19) this.reset(i, false);
      else this.tail(i);
    }
    // Keep the simulation buffer intact; compact only the rendered streaks.
    // Re-evaluate on zero-dt renders as well (settings, resize and recovery).
    let written = 0;
    if (!roofs.length) {
      this.visiblePositions.set(this.positions); written = count * 6;
    } else {
      for (let i = 0; i < count * 6; i += 6) {
        this.head.fromArray(this.positions, i).applyQuaternion(camera.quaternion).add(camera.position);
        this.end.fromArray(this.positions, i + 3).applyQuaternion(camera.quaternion).add(camera.position);
        this.a.x = this.head.x; this.a.y = this.head.y; this.a.progress = worldOrigin - this.head.z;
        this.b.x = this.end.x; this.b.y = this.end.y; this.b.progress = worldOrigin - this.end.z;
        let blocked = false;
        for (const roof of roofs) if (roofBlocksStreak(roof, this.a, this.b)) { blocked = true; break; }
        if (blocked) continue;
        for (let j = 0; j < 6; j++) this.visiblePositions[written++] = this.positions[i + j];
      }
    }
    this.geometry.setDrawRange(0, written / 3);
    this.geometry.attributes.position.needsUpdate = true;
  }
}
