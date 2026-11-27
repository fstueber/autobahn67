import { clamp, driveForce } from './driving.ts';

export type Selector = 'P' | 'R' | 'N' | 'D';
export interface OperationTelemetry { selector: Selector; running: boolean; parkingBrake: boolean }
export const REVERSE_SPEED = 25 / 3.6;
export const STOPPED_SPEED = 1 / 3.6;
export const INTERLOCK_BRAKE = .5;
export type OperationResult = 'ok' | 'accelerator' | 'brake' | 'moving' | 'park-neutral' | 'empty' | 'damaged';

/** Session-local controls. A new journey starts ready to drive, preserving the quick-start UX. */
export class VehicleOperation {
  private selector: Selector = 'D';
  private running: boolean;
  private parkingBrake = false;
  constructor(hasFuel = true) { this.running = hasFuel; }
  get telemetry(): OperationTelemetry { return { selector: this.selector, running: this.running, parkingBrake: this.parkingBrake }; }
  /** Mobile-friendly selector: release the accelerator before selecting a different
   * gear. P/R/D require a stop; N may also be selected while coasting.
   * Unlike ignition and parking-brake release, gear selection does not require
   * a second finger holding the service brake. */
  select(next: Selector, speed: number, accelerator: number): OperationResult {
    if (next === this.selector) return 'ok';
    if (next !== 'N' && !(Math.abs(speed) < STOPPED_SPEED)) return 'moving';
    if (!(accelerator === 0)) return 'accelerator';
    this.selector = next;
    return 'ok';
  }
  /** Both start and shutdown require a stopped car in P/N with the brake held. */
  toggleIgnition(speed: number, brake: number, hasFuel: boolean): OperationResult {
    if (!(Math.abs(speed) < STOPPED_SPEED)) return 'moving';
    if (this.selector !== 'P' && this.selector !== 'N') return 'park-neutral';
    if (!(brake >= INTERLOCK_BRAKE)) return 'brake';
    if (!this.running && !hasFuel) return 'empty';
    this.running = !this.running;
    return 'ok';
  }
  toggleParkingBrake(speed: number, brake: number): OperationResult {
    if (!(Math.abs(speed) < STOPPED_SPEED)) return 'moving';
    if (this.parkingBrake && !(brake >= INTERLOCK_BRAKE)) return 'brake';
    this.parkingBrake = !this.parkingBrake;
    return 'ok';
  }
  stopEngine(): void { this.running = false; }
  exhaustFuel(): void { this.stopEngine(); }
  /** Roadside assistance restores the existing quick-start experience, at rest only. */
  restoreFuel(): void { this.running = true; }
  get held(): boolean { return this.parkingBrake || this.selector === 'P'; }
  get coupled(): boolean { return this.selector === 'D' || this.selector === 'R'; }
  /** Service brakes remain available even when the engine is off. */
  brake(pedal: number): number { return this.held ? 1 : clamp(pedal, 0, 1); }
  /** Signed per-wheel force. Reverse uses first-gear torque with a low speed governor. */
  force(signedSpeed: number, gear: number, throttle: number): number {
    if (!this.running || this.held || !this.coupled) return 0;
    if (this.selector === 'D') return driveForce(Math.abs(signedSpeed), gear, throttle);
    const governor = clamp((REVERSE_SPEED + signedSpeed) / (5 / 3.6), 0, 1);
    return -driveForce(Math.abs(signedSpeed), 1, throttle) * .65 * governor;
  }
}

/** Free-rev approximation for P/N; coupled RPM remains the drivetrain's responsibility. */
export function freeEngineRpm(throttle: number): number { return 850 + 3650 * clamp(throttle, 0, 1); }
