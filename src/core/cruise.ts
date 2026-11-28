import { weatherFraction } from './weather.ts';
import { clamp, driveForce, normalizeControls, resistanceForce, VEHICLE_MASS } from './driving.ts';
import type { Controls, Telemetry } from './driving.ts';

export type CruiseMode = 'cruise' | 'adaptive' | 'limiter';
export type CruiseAction = 'mode' | 'set' | 'resume' | 'cancel' | 'plus' | 'minus';
export interface CruiseLead { gap: number; speed: number } // metres, m/s
export interface CruiseState { mode: CruiseMode; target: number | null; active: boolean; holding: boolean; following: boolean; override: boolean }
export const MIN_TARGET = 30, MAX_TARGET = 190, TARGET_STEP = 5;
const modes: readonly CruiseMode[] = ['cruise', 'adaptive', 'limiter'];

/** Session-local longitudinal assistance. Never changes steering or vehicle pose.
 * All outputs pass through the normal drivetrain, brakes and fuel simulation. */
export class CruiseControl {
  private value: CruiseState = { mode: 'cruise', target: null, active: false, holding: false, following: false, override: false };
  get state(): Readonly<CruiseState> { return { ...this.value }; }
  /** Cancellation retains the selected target for explicit resumption only. */
  cancel(): void { Object.assign(this.value, { active: false, holding: false, following: false, override: false }); }
  private available(t: Telemetry, aligned: boolean): boolean {
    return aligned && t.operation.running && t.operation.selector === 'D' && !t.operation.parkingBrake && !t.fuel.empty && !t.condition.hot && !t.condition.disabled && !t.offroad && Number.isFinite(t.speed);
  }
  /** Targets are integer km/h; a limiter can be set at rest, cruise needs 30 km/h. */
  command(action: CruiseAction, t: Telemetry, brake: number, aligned = true): string {
    const s = this.value;
    if (action === 'cancel') { this.cancel(); return ''; }
    if (action === 'mode') { this.cancel(); s.mode = modes[(modes.indexOf(s.mode) + 1) % modes.length]; s.target = null; return ''; }
    if (action === 'plus' || action === 'minus') {
      if (s.target === null) return 'Set a target speed first';
      s.target = clamp(s.target + (action === 'plus' ? TARGET_STEP : -TARGET_STEP), MIN_TARGET, MAX_TARGET); return '';
    }
    if (!this.available(t, aligned)) return 'Select D and face forward on the road';
    if (brake > 0) return 'Release the brake first';
    // RES explicitly releases the adaptive standstill hold; SET does not.
    if (s.holding && action === 'set') return 'Press RES to continue';
    if (s.mode !== 'limiter' && t.speed < MIN_TARGET && !(s.mode === 'adaptive' && action === 'resume' && s.holding)) return 'Drive at least 30 km/h first';
    if (action === 'set') s.target = clamp(Math.round(t.speed), MIN_TARGET, MAX_TARGET);
    if (s.target === null) return 'Set a target speed first';
    s.active = true; s.holding = false; s.following = false; s.override = false;
    return '';
  }
  /** Brake always wins and cancels CC/ACC; manual gas overrides cruise but never the speed limiter.
   * ACC holds at a standstill until an explicit resume or manual takeover. */
  apply(raw: Controls, t: Telemetry, aligned: boolean, lead?: CruiseLead, weatherRisk = 0): Controls {
    const input = normalizeControls(raw), s = this.value;
    if (!s.active || s.target === null) return input;
    if (!this.available(t, aligned)) { this.cancel(); return input; }
    if (input.brake > 0) { if (s.mode !== 'limiter') this.cancel(); return input; }
    const v = t.speed / 3.6, target = s.target / 3.6;
    s.following = false; s.override = false;
    if (s.mode === 'limiter') {
      // Soft throttle-only limiter, not a velocity clamp or automatic braking.
      return { ...input, throttle: input.throttle * clamp((target - v) / (2 / 3.6), 0, 1) };
    }
    if (input.throttle > 0.01) {
      if (s.holding) this.cancel(); else s.override = true;
      return input;
    }
    if (s.holding) return { ...input, throttle: 0, brake: .35 };
    const risk = s.mode === 'adaptive' ? weatherFraction(weatherRisk) : 0;
    let desired = s.mode === 'adaptive' ? Math.min(target, MAX_TARGET / 3.6 * (1-.25*risk)) : target;
    if (s.mode === 'adaptive' && lead && Number.isFinite(lead.gap) && Number.isFinite(lead.speed)) {
      // Time-gap policy plus a closing-speed stopping envelope. Approximate,
      // deliberately conservative; not an autonomous emergency braking system.
      const gap = Math.max(0, lead.gap), leaderSpeed = Math.max(0, lead.speed);
      const desiredGap = 4 + 2 * risk + (1.8 + 1.2 * risk) * v;
      const following = Math.max(0, leaderSpeed + (gap - desiredGap) / 2.5);
      const stopping = Math.sqrt(leaderSpeed ** 2 + 2 * (2.5 - .75*risk) * Math.max(0, gap - 4 - 2*risk));
      desired = Math.min(desired, following, stopping);
      s.following = Math.min(following, stopping) < Math.min(target, MAX_TARGET / 3.6 * (1-.25*risk)) - .1;
      if (desired < .4 && v < .4) { s.holding = true; return { ...input, throttle: 0, brake: .35 }; }
    }
    // Feed-forward rolling/air resistance plus bounded proportional acceleration.
    const error = desired - v;
    const acceleration = clamp(error * .85, -4.5, 1.4);
    if (acceleration < -.20) return { ...input, throttle: 0, brake: clamp(-acceleration / 7.5, 0, .6) };
    const force = Math.max(0, VEHICLE_MASS * acceleration + resistanceForce(v, false, false));
    const available = 2 * driveForce(v, Math.max(1, t.gear), 1);
    return { ...input, throttle: available > 0 ? clamp(force / available, 0, 1) : 0, brake: 0 };
  }
}
