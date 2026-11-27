import type { Beam } from '../core/equipment.ts';
import * as THREE from 'three';
import type { Car } from '../physics/car.ts';
import { PerformancePolicy } from '../core/mobile.ts';
import type { Quality } from '../core/mobile.ts';
import { createSky } from './environment.ts';
import { Highway } from '../world/highway.ts';
import { TrafficModels } from './traffic-models.ts';
import type { Traffic } from '../traffic/traffic.ts';
import { DrivingMirrors } from './mirrors.ts';
import type { MirrorQuality } from '../core/mirrors.ts';

/** Presentation only: camera follows the rigid body, without feeding back into the physics. */
export class DrivingScene {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(57, 1, 0.08, 850);
  private readonly highway: Highway;
  private readonly trafficModels: TrafficModels;
  trafficCount = 0;
  private readonly mirrors: DrivingMirrors;
  private readonly sky = createSky();
  private readonly headlamps = [-1, 1].map(() => new THREE.SpotLight(0xfff1d4, 0, 65, .27, .65, 2));
  private beam: Beam = 'off';
  private readonly lampOffset = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly eye = new THREE.Vector3();
  private readonly position = new THREE.Vector3();
  private readonly yaw = new THREE.Euler(0, 0, 0, 'YXZ');
  readonly performance = new PerformancePolicy();
  private readonly host: HTMLElement;
  private readonly traffic: Traffic;
  constructor(host: HTMLElement, traffic: Traffic) {
    this.host = host; this.traffic = traffic;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.domElement.setAttribute('aria-label', 'First-person view of the Autobahn');
    host.append(this.renderer.domElement);
    this.scene.background = new THREE.Color(0xc2d7df);
    this.scene.fog = new THREE.Fog(0xc2d7df, 220, 780);
    this.scene.add(new THREE.HemisphereLight(0xe4f2ff, 0x98836a, 1.6));
    const sun = new THREE.DirectionalLight(0xffeed2, 2.2); sun.position.set(-35, 80, 35); this.scene.add(sun);
    this.scene.add(this.sky);
    for (const lamp of this.headlamps) { lamp.visible = false; this.scene.add(lamp, lamp.target); }
    this.highway = new Highway(this.scene);
    this.trafficModels = new TrafficModels(this.scene);
    this.mirrors = new DrivingMirrors(host, this.renderer);
    this.resize();
  }
  resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * this.performance.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.2 ? 69 : 55;
    this.camera.updateProjectionMatrix();
    this.mirrors.layout(this.performance.scale);
  }
  render(car: Car, refreshMirrors = false): void {
    const p = car.body.translation(), q = car.body.rotation();
    this.position.set(p.x, p.y, p.z);
    this.rotation.set(q.x, q.y, q.z, q.w);
    // Keep the camera's roll/pitch subtle to reduce motion sickness on a phone.
    this.yaw.setFromQuaternion(this.rotation, 'YXZ');
    this.yaw.x = THREE.MathUtils.clamp(this.yaw.x * 0.28, -0.045, 0.045) - 0.025;
    this.yaw.z = THREE.MathUtils.clamp(this.yaw.z * 0.25, -0.045, 0.045);
    this.camera.quaternion.setFromEuler(this.yaw);
    this.eye.set(-0.34, 0.72, -0.13).applyQuaternion(this.rotation);
    this.camera.position.copy(this.position).add(this.eye);
    this.sky.position.copy(this.camera.position);
    if (this.beam !== 'off') {
      for (let i = 0; i < this.headlamps.length; i++) {
        const lamp = this.headlamps[i];
        lamp.position.copy(this.position).add(this.lampOffset.set(i === 0 ? -.65 : .65, .15, -1.75).applyQuaternion(this.rotation));
        lamp.target.position.copy(this.position).add(this.lampOffset.set(i === 0 ? -.65 : .65, this.beam === 'high' ? -.3 : -.9, this.beam === 'high' ? -75 : -28).applyQuaternion(this.rotation));
      }
    }
    this.highway.update(car.progress, car.worldOrigin);
    const vehicles = this.traffic.sample(car.progress);
    this.trafficCount = vehicles.length;
    this.trafficModels.update(vehicles, car.worldOrigin);
    if (refreshMirrors) this.mirrors.invalidate();
    this.mirrors.update(this.scene, this.position, this.yaw.y, this.performance.scale, performance.now() / 1000);
    this.renderer.render(this.scene, this.camera);
    this.mirrors.composite();
  }
  /** Shadow-free lights illuminate actual scene geometry; no extra render pass. */
  setHeadlights(beam: Beam): void {
    if (beam === this.beam) return;
    this.beam = beam;
    for (const lamp of this.headlamps) {
      lamp.intensity = beam === 'off' ? 0 : beam === 'high' ? 3500 : 1700;
      lamp.visible = beam !== 'off'; lamp.distance = beam === 'high' ? 120 : 65;
      lamp.angle = beam === 'high' ? .22 : .30;
    }
  }
  setMirrorQuality(value: MirrorQuality): void {
    this.mirrors.setQuality(value); this.mirrors.layout(this.performance.scale);
  }
  setQuality(value: Quality): void {
    this.performance.setQuality(value); this.resize();
  }
  /** Slowly adjust GPU resolution, never physics frequency. */
  adapt(dt: number): void {
    const previous = this.performance.scale;
    this.performance.sample(dt);
    if (previous !== this.performance.scale) this.resize();
  }
}
