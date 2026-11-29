import { fuelBayAt } from './service-area.ts';
import type { FuelBay } from './service-area.ts';
import type { FuelTelemetry } from './fuel.ts';
import type { OperationTelemetry } from './operation.ts';

/** Gameplay pump delivery, litres per second. No economy until v0.4.4. */
export const PUMP_FLOW = 2;
export const PUMP_STOP_SPEED = .5 / 3.6;
export const PUMP_ALIGNMENT = Math.PI / 12;
export type FuelAmount = 5 | 10 | 20 | 'full';
export type PumpStatus = 'away' | 'occupied' | 'align' | 'moving' | 'park' | 'engine' | 'full' | 'ready';
export interface PumpPose { progress: number; x: number; yaw: number; upright: number; speed: number }
export interface PumpAccess { status: PumpStatus; bay?: FuelBay }
const EPSILON = 1e-7;

/** Check both orientations, then fit the rotated chassis footprint in the bay.
 * Coordinates are global progress and world X; floating-origin shifts are irrelevant. */
export function pumpAccess(pose: PumpPose, operation: OperationTelemetry, fuel: FuelTelemetry, occupied: (bay: FuelBay) => boolean = () => false): PumpAccess {
  if (!Object.values(pose).every(Number.isFinite)) return { status: 'away' };
  const bay = fuelBayAt(pose.progress, pose.x);
  if (!bay) return { status: 'away' };
  if (occupied(bay)) return { status: 'occupied', bay };
  const dx = pose.x - bay.x, dz = bay.progress - pose.progress;
  const lateral = Math.cos(bay.yaw) * dx - Math.sin(bay.yaw) * dz;
  const longitudinal = Math.sin(bay.yaw) * dx + Math.cos(bay.yaw) * dz;
  const delta = pose.yaw - bay.yaw;
  const sin = Math.abs(Math.sin(delta)), cos = Math.abs(Math.cos(delta));
  if (pose.upright < .95 || sin > Math.sin(PUMP_ALIGNMENT) ||
      Math.abs(lateral) + .88 * cos + 1.85 * sin > bay.width / 2 ||
      Math.abs(longitudinal) + 1.85 * cos + .88 * sin > bay.length / 2) return { status: 'align', bay };
  if (Math.abs(pose.speed) >= PUMP_STOP_SPEED) return { status: 'moving', bay };
  if (operation.selector !== 'P' && !operation.parkingBrake) return { status: 'park', bay };
  if (operation.running) return { status: 'engine', bay };
  if (fuel.capacity - fuel.litres <= EPSILON) return { status: 'full', bay };
  return { status: 'ready', bay };
}

/** A transaction is bound to one pump bay. Stopping keeps only delivered fuel.
 * The caller supplies a fresh access check and applies delivery to the real tank.
 * Time is explicitly supplied: background time and driving time never count. */
export class RefuellingSession {
  private bayId: string | null = null;
  private requested = 0;
  private delivered = 0;
  private phase: 'idle' | 'pumping' | 'complete' | 'stopped' = 'idle';
  get state() { return { phase: this.phase, requested: this.requested, delivered: this.delivered }; }
  start(access: PumpAccess, fuel: FuelTelemetry, amount: FuelAmount): boolean {
    if (this.phase === 'pumping' || access.status !== 'ready' || !access.bay || ![5,10,20,'full'].includes(amount)) return false;
    const room = Math.max(0, fuel.capacity - fuel.litres);
    this.requested = Math.min(room, amount === 'full' ? room : amount);
    if (!Number.isFinite(this.requested) || this.requested <= EPSILON) return false;
    this.bayId = access.bay.id; this.delivered = 0; this.phase = 'pumping'; return true;
  }
  stop(): void { if (this.phase === 'pumping') this.phase = 'stopped'; }
  reset(): void { this.stop(); this.bayId = null; this.requested = 0; this.delivered = 0; this.phase = 'idle'; }
  step(dt: number, access: PumpAccess, add: (litres: number) => number): void {
    if (this.phase !== 'pumping') return;
    if (access.bay?.id !== this.bayId || access.status !== 'ready') { this.stop(); return; }
    if (!Number.isFinite(dt) || dt <= 0) return;
    const amount = Math.min(this.requested - this.delivered, PUMP_FLOW * Math.min(dt, .1));
    const actual = add(amount);
    if (!Number.isFinite(actual) || actual < 0 || actual > amount + EPSILON) { this.stop(); return; }
    this.delivered += actual;
    if (this.requested - this.delivered <= EPSILON || actual < amount - EPSILON) this.phase = 'complete';
  }
}
