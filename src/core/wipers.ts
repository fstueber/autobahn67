import { seededRandom } from './scenery.ts';

export const GLASS_WIDTH = 1000, GLASS_HEIGHT = 600;
export type WiperMode = 'off' | 'intermittent' | 'slow' | 'fast';
export const WIPER_LABELS: Record<WiperMode, string> = { off: 'OFF', intermittent: 'INT', slow: 'LOW', fast: 'HIGH' };
const modes: readonly WiperMode[] = ['off', 'intermittent', 'slow', 'fast'];
export function nextWiperMode(mode: WiperMode): WiperMode { return modes[(modes.indexOf(mode) + 1) % modes.length]; }
export const WIPER_ARMS = [
  { x: 310, y: 590, radius: 460, start: -2.97, end: -1.15 },
  { x: 790, y: 590, radius: 460, start: -2.97, end: -1.15 },
] as const;
export interface GlassDrop { x: number; y: number; size: number; age: number }
export const MAX_GLASS_DROPS = 220;
const arc = (phase: number) => phase <= 1 ? phase : 2 - phase;
export function bladeAngle(arm: typeof WIPER_ARMS[number], position: number): number {
  return arm.start + (arm.end - arm.start) * position;
}
/** A blade clears the sector actually traversed, not the entire windscreen. */
export function sweptDrop(drop: GlassDrop, before: number, after: number): boolean {
  for (const arm of WIPER_ARMS) {
    const dx = drop.x - arm.x, dy = drop.y - arm.y;
    const r = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
    const a = bladeAngle(arm, before), b = bladeAngle(arm, after);
    if (r >= 35 && r <= arm.radius && angle >= Math.min(a,b) - .017 && angle <= Math.max(a,b) + .017) return true;
  }
  return false;
}
/** Simulation time only. No timers, wall clock, DOM or GPU dependencies. */
export class WindscreenState {
  mode: WiperMode = 'off';
  readonly drops: GlassDrop[] = [];
  private phase = 0;
  private delay = 0;
  private spawn = 0;
  private readonly random = seededRandom(1947);
  get position(): number { return arc(this.phase); }
  get parked(): boolean { return this.phase === 0; }
  cycle(): void { this.mode = nextWiperMode(this.mode); this.delay = 0; }
  clearDrops(): void { this.drops.length = 0; this.spawn = 0; }
  step(dt: number, raining: boolean, speedKmh: number, intensity = Number(raining)): void {
    let remaining = Number.isFinite(dt) ? Math.max(0, Math.min(dt, .1)) : 0;
    const speed = Number.isFinite(speedKmh) ? Math.max(0, Math.min(190, speedKmh)) : 0;
    while (remaining > 1e-9) {
      const step = Math.min(remaining, 1/60); remaining -= step;
      if (raining) {
        this.spawn += step * intensity * (28 + speed * .12);
        while (this.spawn >= 1) {
          this.spawn--;
          if (this.drops.length >= MAX_GLASS_DROPS) this.drops.shift();
          this.drops.push({ x: this.random()*GLASS_WIDTH, y: this.random()*GLASS_HEIGHT, size: 2+this.random()*4, age:0 });
        }
      }
      for (let i = this.drops.length-1; i >= 0; i--) {
        const drop = this.drops[i]; drop.age += step; drop.y += step * (3 + drop.size * 1.5 + speed * .025);
        if (drop.y > GLASS_HEIGHT || drop.age > (raining ? 12 : 2)) this.drops.splice(i,1);
      }
      if (this.parked && this.mode === 'off') continue;
      if (this.delay > 0 && this.mode === 'intermittent') { this.delay = Math.max(0, this.delay-step); continue; }
      const old = this.phase;
      // A complete out-and-back cycle; switching off finishes the current stroke.
      const duration = this.mode === 'fast' ? .75 : 1.35;
      const end = Math.min(2, old + step * 2 / duration);
      for (let i = this.drops.length-1; i >= 0; i--) {
        const d = this.drops[i];
        if (sweptDrop(d, arc(old), arc(Math.min(end, old < 1 ? 1 : 2))) || (old < 1 && end > 1 && sweptDrop(d,1,arc(end)))) this.drops.splice(i,1);
      }
      this.phase = end >= 2 ? 0 : end;
      if (end >= 2 && this.mode === 'intermittent') this.delay = 1.6;
    }
  }
}
