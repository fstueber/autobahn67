import { roadSlope } from '../core/driving.ts';
import type { CruiseLead } from '../core/cruise.ts';
import { VEHICLE_LENGTH, VEHICLE_WIDTH } from './traffic.ts';
import type { TrafficVehicle } from './traffic.ts';
export const ACC_RANGE = 180;
/** Select the nearest forward bumper in the player's current lateral corridor.
 * Continuous offsets detect vehicles already moving across lane boundaries. */
export function cruiseLeader(progress: number, offset: number, vehicles: readonly TrafficVehicle[], direction:1|-1=1): CruiseLead | undefined {
  let nearest: CruiseLead | undefined;
  if (!Number.isFinite(progress) || !Number.isFinite(offset)) return;
  for (const car of vehicles) {
    const delta = direction*(car.progress - progress);
    if (car.groundY !== undefined || car.direction !== direction || delta <= 0 || delta > ACC_RANGE + 10 || Math.abs(car.offset - offset) > .88 + VEHICLE_WIDTH[car.kind] / 2 + .35) continue;
    const gap = Math.max(0, delta * Math.hypot(1, roadSlope(progress + direction*delta / 2)) - 1.85 - VEHICLE_LENGTH[car.kind] / 2);
    if (gap <= ACC_RANGE && (!nearest || gap < nearest.gap)) nearest = { gap, speed: car.speed };
  }
  return nearest;
}
