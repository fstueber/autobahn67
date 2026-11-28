import { weatherFraction } from '../core/weather.ts';
import { clamp, STEP } from '../core/driving.ts';

/** Longitudinal driving parameters (SI units). Comfortable braking is positive. */
export interface DriverProfile {
  readonly desiredSpeed: number;
  readonly acceleration: number;
  readonly comfortableBraking: number;
  readonly headway: number;
  readonly minimumGap: number;
  readonly emergencyBraking: number;
}
export interface Leader {
  /** Bumper-to-bumper distance, not centre distance. */
  readonly gap: number;
  /** Velocity projected into the follower's direction of travel. */
  readonly speed: number;
}

/** Intelligent Driver Model with bounded emergency deceleration.
 * Free-road acceleration approaches zero at the desired speed. A closing
 * follower increases its desired gap; a receding leader reduces that term.
 * The small denominator floor also handles overlapping external obstacles.
 */
export function driverAcceleration(profile: DriverProfile, speed: number, leader?: Leader): number {
  const v = Math.max(0, speed);
  const free = (v / profile.desiredSpeed) ** 4;
  let interaction = 0;
  if (leader) {
    const closing = v - leader.speed;
    const desiredGap = profile.minimumGap + Math.max(0, v * profile.headway +
      v * closing / (2 * Math.sqrt(profile.acceleration * profile.comfortableBraking)));
    interaction = (desiredGap / Math.max(0.1, leader.gap)) ** 2;
  }
  return clamp(profile.acceleration * (1 - free - interaction), -profile.emergencyBraking, profile.acceleration);
}

/** Exact constant-acceleration displacement until a stop, never reversing. */
export function advanceDriver(speed: number, acceleration: number, dt = STEP): { speed: number; distance: number } {
  const v = Math.max(0, speed);
  const duration = acceleration < 0 ? Math.min(dt, v / -acceleration) : dt;
  return { speed: Math.max(0, v + acceleration * duration), distance: Math.max(0, v * duration + 0.5 * acceleration * duration ** 2) };
}

/** Keep baseline driver traits immutable; adverse conditions reduce speed and increase spacing. */
export function weatherDriver(profile: DriverProfile, severity: number): DriverProfile {
  const risk = weatherFraction(severity);
  if (!risk) return profile;
  return { ...profile, desiredSpeed: profile.desiredSpeed * (1-.25*risk),
    acceleration: profile.acceleration * (1-.25*risk),
    comfortableBraking: profile.comfortableBraking * (1-.25*risk),
    emergencyBraking: profile.emergencyBraking * (1-.28*risk),
    headway: profile.headway * (1+.65*risk), minimumGap: profile.minimumGap + risk*2 };
}
