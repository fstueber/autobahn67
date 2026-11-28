import { clamp, LANE_WIDTH } from '../core/driving.ts';
import { driverAcceleration } from './driver.ts';
import type { DriverProfile, Leader } from './driver.ts';

export const LANE_CHANGE_DURATION = 3.2;
export const LANE_CHANGE_COOLDOWN = 5;
export const INDICATOR_LEAD = .7;
export interface LaneChange { readonly target: number; readonly elapsed: number }
export interface Follower { readonly profile: DriverProfile; readonly speed: number; readonly currentLeader?: Leader; readonly newLeader: Leader }
/** Smoothstep has zero lateral velocity at both ends of the manoeuvre. */
export function laneChangeMotion(elapsed: number): { fraction: number; rate: number } {
  const t = clamp((elapsed - INDICATOR_LEAD) / LANE_CHANGE_DURATION, 0, 1);
  return { fraction: t * t * (3 - 2 * t), rate: 6 * t * (1 - t) / LANE_CHANGE_DURATION };
}
/** Conservative MOBIL-inspired decision: gain, courtesy to the new follower,
 * predicted clearance and a keep-right incentive. Not a full MOBIL implementation.
 * The player is never assigned a driver profile or controlled by this model.
 */
export function laneChangeScore(profile: DriverProfile, speed: number, current: Leader | undefined,
    ahead: Leader | undefined, behind: Follower | undefined, rearGap: number, rearSpeed: number, right: boolean, weatherRisk = 0): number {
  const horizon = INDICATOR_LEAD + LANE_CHANGE_DURATION;
  if (ahead && ahead.gap < Math.max(8, speed * (.9 + .65 * weatherRisk)) + Math.max(0, speed - ahead.speed) * horizon) return -Infinity;
  if (rearGap < Math.max(8, rearSpeed * (.9 + .65 * weatherRisk)) + Math.max(0, rearSpeed - speed) * horizon) return -Infinity;
  const next = driverAcceleration(profile, speed, ahead), previous = driverAcceleration(profile, speed, current);
  if (next < -profile.comfortableBraking) return -Infinity;
  let courtesy = 0;
  if (behind) {
    const after = driverAcceleration(behind.profile, behind.speed, behind.newLeader);
    if (after < -Math.min(2.5, behind.profile.comfortableBraking)) return -Infinity;
    courtesy = .3 * Math.min(0, after - driverAcceleration(behind.profile, behind.speed, behind.currentLeader));
  }
  return next - previous + courtesy + (right ? .45 : -.25);
}
/** Direction-correct lateral velocity in world X, ignoring road curvature. */
export function laneChangeVelocity(direction: number, lane: number, target: number, elapsed: number): number {
  return direction * (lane - target) * LANE_WIDTH * laneChangeMotion(elapsed).rate;
}
