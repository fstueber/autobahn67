import * as THREE from 'three';
import { MIRROR_IDS, MIRROR_POSES, MirrorScheduler, mirrorProfile, mirrorViewport, reflectedU } from '../core/mirrors.ts';
import type { MirrorId, MirrorQuality, MirrorProfile, Viewport } from '../core/mirrors.ts';

interface MirrorView {
  frame: HTMLElement;
  aperture: HTMLElement;
  camera: THREE.PerspectiveCamera;
  target: THREE.WebGLRenderTarget | null;
  viewport: Viewport | null;
  ready: boolean;
}

/** Rear-facing render targets share the main WebGL context, world and traffic meshes.
 * A screen-space pass presents them in transparent cockpit apertures, without GPU readback,
 * extra canvases, or separate world simulations. All GPU objects are owned by this class.
 */
export class DrivingMirrors {
  private readonly views = new Map<MirrorId, MirrorView>();
  private readonly scheduler = new MirrorScheduler();
  private readonly screen = new THREE.Scene();
  private readonly screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  private readonly geometry = new THREE.PlaneGeometry(2, 2);
  private readonly material = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false });
  private readonly local = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly heading = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly savedViewport = new THREE.Vector4();
  private profile: MirrorProfile | null = null;
  private force = true;
  quality: MirrorQuality = 'auto';
  private readonly host: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;

  constructor(host: HTMLElement, renderer: THREE.WebGLRenderer) {
    this.host = host;
    this.renderer = renderer;
    const uv = this.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, reflectedU(uv.getX(i)));
    uv.needsUpdate = true;
    this.screenCamera.position.z = 1;
    const quad = new THREE.Mesh(this.geometry, this.material); quad.frustumCulled = false; this.screen.add(quad);
    for (const id of MIRROR_IDS) {
      const frame = document.getElementById(`mirror-${id}`);
      const aperture = frame?.querySelector<HTMLElement>('.mirror-glass');
      if (!frame || !aperture) throw new Error(`Missing ${id} mirror aperture`);
      this.views.set(id, { frame, aperture, camera: new THREE.PerspectiveCamera(MIRROR_POSES[id].fov, 1, .08, 850), target: null, viewport: null, ready: false });
    }
  }
  setQuality(quality: MirrorQuality): void { this.quality = quality; this.profile = null; }
  /** Re-measure only when the viewport or quality changes, not on every frame. */
  layout(mainScale: number): void {
    this.profile = mirrorProfile(this.quality, mainScale);
    const host = this.host.getBoundingClientRect();
    for (const [id, view] of this.views) {
      view.frame.hidden = this.quality === 'off';
      view.frame.classList.remove('mirror-ready');
      view.viewport = view.frame.hidden ? null : mirrorViewport(view.aperture.getBoundingClientRect(), host);
      if (!view.viewport) {
        view.target?.dispose(); view.target = null; view.ready = false; continue;
      }
      const { width, height } = view.viewport;
      const targetWidth = id === 'rear' ? this.profile.rearWidth : this.profile.sideWidth;
      const targetHeight = Math.max(1, Math.round(targetWidth * height / width));
      if (!view.target) {
        view.target = new THREE.WebGLRenderTarget(targetWidth, targetHeight, {
          minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false
        });
        view.target.texture.generateMipmaps = false;
      } else if (view.target.width !== targetWidth || view.target.height !== targetHeight) view.target.setSize(targetWidth, targetHeight);
      view.camera.aspect = width / height; view.camera.updateProjectionMatrix(); view.ready = false;
    }
    this.invalidate();
  }
  invalidate(): void { this.scheduler.invalidate(); this.force = true; }
  /** Render the same world from the three reflected viewing directions, using yaw only
   * to keep the mirrors steady during minor suspension movement. The sky's 800 m dome
   * remains inside the 850 m far plane; short fog masks the finite rear traffic window.
   */
  update(scene: THREE.Scene, position: THREE.Vector3, yaw: number, mainScale: number, now: number, bus=false): void {
    if (this.profile !== mirrorProfile(this.quality, mainScale)) this.layout(mainScale);
    const profile = this.profile!;
    const visible = MIRROR_IDS.filter(id => !!this.views.get(id)!.target);
    const due = this.scheduler.due(now, profile, visible, this.force);
    if (!due.length) return;
    this.force = false;
    const fog = scene.fog, autoClear = this.renderer.autoClear;
    const previousTarget = this.renderer.getRenderTarget();
    this.renderer.getViewport(this.savedViewport);
    // Match the world fog colour, but fade out before the streamed traffic ends at 160 m.
    if (fog instanceof THREE.Fog) scene.fog = new THREE.Fog(fog.color, Math.min(fog.near, 65), Math.min(fog.far, 150));
    this.heading.setFromAxisAngle(this.up, yaw);
    try {
      this.renderer.autoClear = true;
      for (const id of due) {
        const view = this.views.get(id)!, pose = MIRROR_POSES[id];
        if (!view.target) continue;
        this.local.set(bus ? (id==='rear'?0:Math.sign(pose.x)*1.48):pose.x, bus ? .65 : pose.y, bus ? -5.25 : pose.z).applyQuaternion(this.heading);
        view.camera.position.copy(position).add(this.local);
        this.direction.set(pose.outward, 0, 1).applyQuaternion(this.heading);
        view.camera.lookAt(this.look.copy(view.camera.position).add(this.direction));
        this.renderer.setRenderTarget(view.target);
        this.renderer.render(scene, view.camera);
        view.ready = true; view.frame.classList.add('mirror-ready'); this.scheduler.rendered(id, now);
      }
    } finally {
      scene.fog = fog;
      this.renderer.setRenderTarget(previousTarget);
      this.renderer.setViewport(this.savedViewport);
      this.renderer.autoClear = autoClear;
    }
  }
  /** Composite cached textures after the forward scene. No clear or depth writes: only
   * the mirror rectangles replace pixels. CSS supplies the surrounding housings.
   */
  composite(): void {
    const autoClear = this.renderer.autoClear;
    this.renderer.getViewport(this.savedViewport);
    try {
      this.renderer.autoClear = false;
      for (const view of this.views.values()) {
        if (!view.ready || !view.target || !view.viewport) continue;
        const { x, y, width, height } = view.viewport;
        if (this.material.map !== view.target.texture) {
          if (!this.material.map) this.material.needsUpdate = true;
          this.material.map = view.target.texture;
        }
        this.renderer.setViewport(x, y, width, height);
        this.renderer.render(this.screen, this.screenCamera);
      }
    } finally {
      this.renderer.setViewport(this.savedViewport);
      this.renderer.autoClear = autoClear;
    }
  }
  dispose(): void {
    for (const view of this.views.values()) { view.target?.dispose(); view.target = null; view.frame.hidden = true; }
    this.material.dispose(); this.geometry.dispose();
  }
}
