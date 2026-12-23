import { clamp } from './driving.ts';
import type { MirrorQuality } from './mirrors.ts';

export type Sensitivity = 'gentle' | 'normal' | 'quick';
export type Quality = 'auto' | 'low' | 'balanced' | 'high' | 'ultra';
export interface MobileSettings { sensitivity: Sensitivity; quality: Quality; showFps: boolean; mirrorQuality: MirrorQuality }
export const DEFAULT_SETTINGS: MobileSettings = { sensitivity: 'normal', quality: 'auto', showFps: false, mirrorQuality: 'auto' };

/** Validate independently so old or malformed stored settings cannot prevent startup. */
export function parseSettings(raw: string | null): MobileSettings {
  try {
    const v = JSON.parse(raw ?? 'null');
    return {
      sensitivity: ['gentle', 'normal', 'quick'].includes(v?.sensitivity) ? v.sensitivity : 'normal',
      quality: ['auto', 'low', 'balanced', 'high', 'ultra'].includes(v?.quality) ? v.quality : 'auto',
      showFps: v?.showFps === true,
      mirrorQuality: ['auto', 'off', 'low', 'balanced', 'high'].includes(v?.mirrorQuality) ? v.mirrorQuality : 'auto'
    };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

/** A relative drag, with a dead zone and sensitivity independent of screen pixel density. */
export function dragSteering(delta: number, width: number, sensitivity: Sensitivity): number {
  const travel = Math.max(40, width * ({ gentle: .65, normal: .48, quick: .34 }[sensitivity]));
  const magnitude = clamp((Math.abs(delta) - 3) / (travel - 3), 0, 1);
  return Math.sign(delta) * magnitude || 0;
}

/** Project the device's up vector into screen coordinates; yaw is irrelevant.
 * Returns null when lying almost flat (roll is ill-defined) or sensor data is absent.
 * The sign convention is positive for the screen's right edge lowering.
 */
export function screenRoll(beta: number | null, gamma: number | null, angle: number): number | null {
  if (beta === null || gamma === null || ![beta, gamma, angle].every(Number.isFinite)) return null;
  const rad = Math.PI / 180, b = beta * rad, g = gamma * rad, a = angle * rad;
  const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b);
  const right = x * Math.cos(a) - y * Math.sin(a), up = x * Math.sin(a) + y * Math.cos(a);
  if (Math.hypot(right, up) < .25) return null;
  return Math.atan2(-right, up) / rad;
}
export function angleDelta(angle: number, neutral: number): number {
  return ((angle - neutral + 180) % 360 + 360) % 360 - 180;
}
export function tiltSteering(roll: number, neutral: number, sensitivity: Sensitivity): number {
  const delta = angleDelta(roll, neutral);
  const range = { gentle: 40, normal: 30, quick: 20 }[sensitivity];
  return Math.sign(delta) * clamp((Math.abs(delta) - 3) / (range - 3), 0, 1) || 0;
}

/** Resolution policy samples active frames only. A sustained recovery is required to raise quality. */
export class PerformancePolicy {
  private frames = 0;
  private elapsed = 0;
  private goodWindows = 0;
  private autoScale = 1;
  fps: number | null = null;
  quality: Quality = 'auto';
  get scale(): number {
    return this.quality === 'auto' ? this.autoScale : { low: .65, balanced: .85, high: 1, ultra: 1.15 }[this.quality];
  }
  setQuality(value: Quality): void {
    this.quality = value; this.autoScale = 1; this.reset();
  }
  /** Discard interrupted samples but retain the current adaptive resolution. */
  reset(): void { this.frames = 0; this.elapsed = 0; this.goodWindows = 0; this.fps = null; }
  sample(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (dt > .5) { this.reset(); return; }
    this.frames++; this.elapsed += dt;
    if (this.elapsed < 2) return;
    this.fps = this.frames / this.elapsed;
    this.frames = 0; this.elapsed = 0;
    if (this.quality !== 'auto') return;
    if (this.fps < 45) {
      this.autoScale = Math.max(.6, Math.round((this.autoScale - .1) * 100) / 100); this.goodWindows = 0;
    } else if (this.fps >= 55) {
      if (++this.goodWindows >= 2) {
        this.autoScale = Math.min(1, Math.round((this.autoScale + .05) * 100) / 100); this.goodWindows = 0;
      }
    } else { this.goodWindows = 0; }
  }
}
