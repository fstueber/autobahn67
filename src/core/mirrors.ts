/** Mirror configuration and scheduling, independent of the browser and Three.js. */
export type MirrorQuality = 'auto' | 'off' | 'low' | 'balanced' | 'high';
export type MirrorId = 'rear' | 'left' | 'right';
export const MIRROR_IDS: readonly MirrorId[] = ['rear', 'left', 'right'];
export interface MirrorProfile { rearWidth: number; sideWidth: number; rearHz: number; sideHz: number }
const PROFILES: Record<Exclude<MirrorQuality, 'auto'>, MirrorProfile> = {
  off: { rearWidth: 0, sideWidth: 0, rearHz: 0, sideHz: 0 },
  low: { rearWidth: 128, sideWidth: 96, rearHz: 10, sideHz: 6 },
  balanced: { rearWidth: 224, sideWidth: 144, rearHz: 15, sideHz: 10 },
  high: { rearWidth: 320, sideWidth: 192, rearHz: 24, sideHz: 15 }
};
export function mirrorProfile(quality: MirrorQuality, mainScale: number): MirrorProfile {
  // Follow adaptive resolution without running a second independent FPS controller.
  const effective = quality === 'auto' ? mainScale < .85 ? 'low' : 'balanced' : quality;
  return PROFILES[effective];
}
export interface MirrorPose { x: number; y: number; z: number; outward: number; fov: number }
/** Local chassis coordinates: -Z forward, +X right. Look backward (+Z).
 * Side cameras sit outside the cabin and look slightly outward into adjacent lanes.
 */
export const MIRROR_POSES: Readonly<Record<MirrorId, MirrorPose>> = {
  rear: { x: 0, y: .72, z: .45, outward: 0, fov: 29 },
  left: { x: -1.05, y: .47, z: -.05, outward: -.24, fov: 37 },
  right: { x: 1.05, y: .47, z: -.05, outward: .24, fov: 37 }
};
export interface Rect { left: number; top: number; width: number; height: number }
export interface Viewport { x: number; y: number; width: number; height: number }
/** Convert DOM top-left coordinates to default-framebuffer bottom-left CSS pixels.
 * Three.js applies its configured pixel ratio when setting a screen viewport.
 */
export function mirrorViewport(aperture: Rect, host: Rect): Viewport | null {
  if (![aperture.left, aperture.top, aperture.width, aperture.height, host.left, host.top, host.width, host.height].every(Number.isFinite)) return null;
  const x = Math.round(aperture.left - host.left), top = Math.round(aperture.top - host.top);
  const right = Math.round(aperture.left - host.left + aperture.width), bottom = Math.round(aperture.top - host.top + aperture.height);
  const width = right - x, height = bottom - top;
  if (width < 2 || height < 2 || x < 0 || top < 0 || right > Math.round(host.width) || bottom > Math.round(host.height)) return null;
  return { x, y: Math.round(host.height) - bottom, width, height };
}
/** A mirror image is reflected horizontally, never vertically. */
export function reflectedU(u: number): number { return 1 - u; }
/** Round-robin scheduling bounds extra world renders to one per active frame.
 * A forced refresh (initialization, resize, reset) can update all visible views.
 */
export class MirrorScheduler {
  private cursor = 0;
  private readonly last = new Map<MirrorId, number>();
  invalidate(): void { this.last.clear(); this.cursor = 0; }
  due(now: number, profile: MirrorProfile, visible: readonly MirrorId[], force = false): MirrorId[] {
    if (!Number.isFinite(now)) return [];
    const enabled = (id: MirrorId) => visible.includes(id) && (id === 'rear' ? profile.rearHz : profile.sideHz) > 0;
    if (force) return MIRROR_IDS.filter(enabled);
    for (let i = 0; i < MIRROR_IDS.length; i++) {
      const index = (this.cursor + i) % MIRROR_IDS.length, id = MIRROR_IDS[index];
      if (!enabled(id)) continue;
      const hz = id === 'rear' ? profile.rearHz : profile.sideHz;
      const last = this.last.get(id);
      if (last === undefined || now < last || now - last >= 1 / hz - .000001) {
        this.cursor = (index + 1) % MIRROR_IDS.length;
        return [id];
      }
    }
    return [];
  }
  rendered(id: MirrorId, now: number): void { this.last.set(id, now); }
}
