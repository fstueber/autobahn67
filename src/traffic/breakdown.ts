/** Motorway incidents are fixed-step, kinematic events. No new vehicles or colliders. */
export const BREAKDOWN_FIRST = 45;
export const BREAKDOWN_INTERVAL = 90;
export const BREAKDOWN_MIN_STOP = 25;
export const BREAKDOWN_MAX_STOP = 45;
export const BREAKDOWN_DECELERATION = 3.2;
export const BREAKDOWN_WARNING_RANGE = 300;
export interface TrafficBreakdown {
  readonly remaining: number;
  readonly elapsed: number;
}

/** The dwell timer only starts once the vehicle has actually stopped. */
export function advanceBreakdown(state: TrafficBreakdown, speed: number, dt: number): TrafficBreakdown | undefined {
  if (!Number.isFinite(dt) || dt <= 0) return state;
  const remaining = Math.max(0, state.remaining - (speed <= .01 ? dt : 0));
  return remaining <= 1e-9 ? undefined : { remaining, elapsed: state.elapsed + dt };
}
