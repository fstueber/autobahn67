import { screenRoll, tiltSteering } from '../core/mobile.ts';
import type { Sensitivity } from '../core/mobile.ts';

export function screenAngle(): number {
  const legacy = (window as Window & { orientation?: number }).orientation;
  return screen.orientation?.angle ?? (typeof legacy === 'number' ? legacy : 0);
}

type OrientationConstructor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

/** Opt-in sensor input. Never retains a stale steering command after interrupted sensor delivery. */
export class TiltInput {
  private listening = false;
  private generation = 0;
  private sample: { roll: number; at: number; angle: number } | null = null;
  private neutral: number | null = null;
  private readonly onOrientation = (e: DeviceOrientationEvent) => {
    const angle = screenAngle(), roll = screenRoll(e.beta, e.gamma, angle);
    if (roll === null) { this.invalidate(); return; }
    if (this.sample && (this.sample.angle !== angle || performance.now() - this.sample.at >= 750)) this.neutral = null;
    this.sample = { roll, at: performance.now(), angle };
    if (this.neutral === null) this.neutral = roll;
  };
  get active(): boolean { return this.listening; }
  get ready(): boolean { return this.neutral !== null && this.fresh(); }
  private fresh(): boolean {
    return this.sample !== null && this.sample.angle === screenAngle() && performance.now() - this.sample.at < 750;
  }
  /** Call directly from a user gesture for Safari's permission requirement. */
  async enable(): Promise<string | null> {
    if (this.listening) return null;
    const token = ++this.generation;
    if (!window.isSecureContext) return 'Tilt requires HTTPS or localhost. Touch steering is available.';
    if (typeof DeviceOrientationEvent === 'undefined') return 'This browser does not support tilt steering.';
    try {
      const ctor = DeviceOrientationEvent as OrientationConstructor;
      if (typeof ctor.requestPermission === 'function' && await ctor.requestPermission() !== 'granted') {
        return 'Motion access was not granted. Touch steering is available.';
      }
      if (token !== this.generation) return 'Tilt activation cancelled.';
      this.listening = true; this.invalidate();
      window.addEventListener('deviceorientation', this.onOrientation);
      return null;
    } catch { return 'Motion access failed. Touch steering is available.'; }
  }
  disable(): void {
    ++this.generation; this.listening = false;
    window.removeEventListener('deviceorientation', this.onOrientation); this.invalidate();
  }
  invalidate(): void { this.sample = null; this.neutral = null; }
  calibrate(): boolean {
    if (!this.fresh() || !this.sample) return false;
    this.neutral = this.sample.roll; return true;
  }
  read(sensitivity: Sensitivity): number {
    return this.ready && this.sample && this.neutral !== null ? tiltSteering(this.sample.roll, this.neutral, sensitivity) : 0;
  }
}
