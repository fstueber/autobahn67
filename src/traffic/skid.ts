import { weatherFraction } from '../core/weather.ts';

/** A bounded kinematic loss-of-control event, not a tire/aquaplaning solver. */
export const SKID_DURATION = 3.4;
export const SKID_COOLDOWN = 24;
export const SKID_MIN_SPEED = 18; // m/s
export interface TrafficSkid { readonly elapsed: number; readonly side: -1 | 1 }

/** A single opportunity per active simulation second, only in heavy rain on wet asphalt. */
export function skidChance(intensity: number, wetness: number): number {
  return .20 * Math.max(0, (weatherFraction(intensity) - .73) / .27)
    * Math.max(0, (weatherFraction(wetness) - .65) / .35);
}

/** Smooth drift out and back, with countersteer and bounded yaw. Both ends are parked
 * on the lane centre with zero lateral velocity. Distances are in road coordinates. */
export function skidMotion(skid: TrafficSkid): { offset: number; lateralSpeed: number; yaw: number; deceleration: number } {
  const t = Math.max(0, Math.min(1, skid.elapsed / SKID_DURATION));
  if (t === 0 || t === 1) return { offset: 0, lateralSpeed: 0, yaw: 0, deceleration: 0 };
  const envelope = Math.sin(Math.PI * t) ** 2;
  return {
    offset: skid.side * .72 * envelope,
    lateralSpeed: skid.side * .72 * Math.PI / SKID_DURATION * Math.sin(2 * Math.PI * t),
    yaw: -skid.side * .13 * Math.sin(2 * Math.PI * t),
    deceleration: 2.6 * envelope,
  };
}
