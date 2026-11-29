import { repairBayAt } from './service-area.ts';
import type { RepairBay } from './service-area.ts';
import { NORMAL_TEMPERATURE, WORKSHOP_COOL_RATE, WORKSHOP_REPAIR_RATE } from './condition.ts';
import type { ConditionTelemetry } from './condition.ts';
import type { OperationTelemetry } from './operation.ts';
import { PUMP_ALIGNMENT, PUMP_STOP_SPEED } from './refuelling.ts';
import type { PumpPose } from './refuelling.ts';

export type WorkshopStatus = 'away' | 'occupied' | 'align' | 'moving' | 'park' | 'engine' | 'serviced' | 'ready';
export interface WorkshopAccess { status: WorkshopStatus; bay?: RepairBay }
export function needsWorkshop(c: ConditionTelemetry): boolean {
  return c.health < 100 || c.temperature > NORMAL_TEMPERATURE || c.disabled;
}
/** Same chassis dimensions and safety interlocks as a fuel bay. Both headings
 * are accepted so a player may reverse into the workshop. */
export function workshopAccess(pose: PumpPose, operation: OperationTelemetry, condition: ConditionTelemetry, occupied: (bay: RepairBay) => boolean = () => false): WorkshopAccess {
  if (!Object.values(pose).every(Number.isFinite)) return { status: 'away' };
  const bay = repairBayAt(pose.progress, pose.x);
  if (!bay) return { status: 'away' };
  if (occupied(bay)) return { status: 'occupied', bay };
  const dx = pose.x - bay.x, dz = bay.progress - pose.progress;
  const lateral = Math.cos(bay.yaw) * dx - Math.sin(bay.yaw) * dz;
  const longitudinal = Math.sin(bay.yaw) * dx + Math.cos(bay.yaw) * dz;
  const sin = Math.abs(Math.sin(pose.yaw - bay.yaw)), cos = Math.abs(Math.cos(pose.yaw - bay.yaw));
  if (pose.upright < .95 || sin > Math.sin(PUMP_ALIGNMENT) ||
      Math.abs(lateral) + .88 * cos + 1.85 * sin > bay.width / 2 ||
      Math.abs(longitudinal) + 1.85 * cos + .88 * sin > bay.length / 2) return { status: 'align', bay };
  if (Math.abs(pose.speed) >= PUMP_STOP_SPEED) return { status: 'moving', bay };
  if (operation.selector !== 'P' && !operation.parkingBrake) return { status: 'park', bay };
  if (operation.running) return { status: 'engine', bay };
  return { status: needsWorkshop(condition) ? 'ready' : 'serviced', bay };
}
/** The session tracks performed work, not a second condition balance. Partial
 * repairs survive cancellation. The next transaction starts from actual wear. */
export class WorkshopSession {
  private bayId: string | null = null;
  private elapsed = 0;
  private duration = 0;
  private phase: 'idle' | 'repairing' | 'complete' | 'stopped' = 'idle';
  get state() { return { phase: this.phase, elapsed: this.elapsed, duration: this.duration }; }
  start(access: WorkshopAccess, condition: ConditionTelemetry): boolean {
    if (this.phase === 'repairing' || access.status !== 'ready' || !access.bay || !needsWorkshop(condition)) return false;
    const duration = Math.max(.1, (100 - condition.health) / WORKSHOP_REPAIR_RATE, (condition.temperature - NORMAL_TEMPERATURE) / WORKSHOP_COOL_RATE);
    if (!Number.isFinite(duration)) return false;
    this.bayId = access.bay.id; this.elapsed = 0; this.duration = duration; this.phase = 'repairing'; return true;
  }
  stop(): void { if (this.phase === 'repairing') this.phase = 'stopped'; }
  reset(): void { this.stop(); this.bayId = null; this.elapsed = 0; this.duration = 0; this.phase = 'idle'; }
  step(dt: number, access: WorkshopAccess, apply: (dt: number) => ConditionTelemetry | undefined): void {
    if (this.phase !== 'repairing') return;
    if (access.bay?.id !== this.bayId || access.status !== 'ready') { this.stop(); return; }
    if (!Number.isFinite(dt) || dt <= 0) return;
    const elapsed = Math.min(dt, .1);
    const condition = apply(elapsed);
    if (!condition) { this.stop(); return; }
    this.elapsed += elapsed;
    if (!needsWorkshop(condition)) { this.elapsed = this.duration; this.phase = 'complete'; }
  }
}
