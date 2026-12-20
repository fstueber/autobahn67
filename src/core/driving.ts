import type { ConditionTelemetry } from './condition.ts';
import type { OperationTelemetry } from './operation.ts';
import type { FuelTelemetry } from './fuel.ts';

/** Simulation units: metres, seconds, radians, metres per second. */
export const STEP = 1 / 60;
export const MAX_SPEED = 190 / 3.6;
export const LANE_WIDTH = 3.75;
export const ROAD_HALF = 3 * LANE_WIDTH / 2;
/** Centre offset of the opposing carriageway, including the median. */
export const OPPOSITE_CENTER = -2 * ROAD_HALF - 4.5;
export const SHOULDER_WIDTH = 3;
export const VEHICLE_MASS = 1350;
export const WHEELBASE = 2.64;
export const WHEEL_RADIUS = 0.33;
export const MAX_LATERAL_ACCELERATION = 4.8;
export interface Controls { steer: number; throttle: number; brake: number }
export interface Telemetry { speed: number; rpm: number; gear: number; distance: number; steer: number; offroad: boolean; fuel: FuelTelemetry; operation: OperationTelemetry; condition: ConditionTelemetry }
export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

// Long wavelengths keep the motorway curvature compatible with high-speed steering.
const waves = [[22, 240], [38, 440], [-12, 155]] as const;
/** Smooth, deterministic road centre, with a straight heading at the starting point. */
export function roadCenter(s: number): number {
  return waves.reduce((sum, [a, w]) => sum + a * (1 - Math.cos(s / w)), 0);
}
export function roadSlope(s: number): number {
  return waves.reduce((sum, [a, w]) => sum + a / w * Math.sin(s / w), 0);
}
/** Signed curvature in inverse metres; used for road design validation. */
export function roadCurvature(s: number): number {
  const second = waves.reduce((sum, [a, w]) => sum + a / (w * w) * Math.cos(s / w), 0);
  return second / Math.pow(1 + roadSlope(s) ** 2, 1.5);
}
/** Signed lateral distance from the road centre, approximately normal to the road. */
export function roadOffset(x: number, s: number): number {
  return (x - roadCenter(s)) / Math.hypot(1, roadSlope(s));
}
/** The right hard shoulder is paved; the left median has only a narrow paved verge. */
export function isOffroad(offset: number): boolean {
  return offset < -ROAD_HALF - 1 || offset > ROAD_HALF + SHOULDER_WIDTH;
}
/** Full lock at low speed, with a bicycle-model lateral acceleration limit at speed.
 * The limit is a steering calibration, not a guarantee of actual tire forces.
 */
export function steeringAngle(input: number, speed: number, wheelbase = WHEELBASE, maxSteer = .48, lateralAcceleration = MAX_LATERAL_ACCELERATION): number {
  const v2 = speed * speed;
  const limit = Math.min(maxSteer, Math.atan(wheelbase * lateralAcceleration / Math.max(v2, 0.01)));
  // A gentle progressive response makes small thumb movements useful on the motorway.
  const x = clamp(input, -1, 1);
  return (0.65 * x + 0.35 * x ** 3) * limit;
}
export function smoothSteering(current: number, target: number, dt: number): number {
  return current + (clamp(target, -1, 1) - current) * (1 - Math.exp(-dt * 12));
}
/** The brake overrides the accelerator at the simulation boundary as well as in the UI. */
export function normalizeControls(input: Controls): Controls {
  const finite = (n: number) => Number.isFinite(n) ? n : 0;
  const brake = clamp(finite(input.brake), 0, 1);
  return { steer: clamp(finite(input.steer), -1, 1), throttle: brake > 0 ? 0 : clamp(finite(input.throttle), 0, 1), brake };
}

const ratios = [3.55, 2.2, 1.52, 1.16, 0.91, 0.73];
const FINAL_DRIVE = 3.65;
export const SHIFT_INTERVAL = 0.45;
export const SHIFT_CUT = 0.15;
export function engineRpm(speed: number, gear: number, throttle: number): number {
  const wheelRpm = Math.abs(speed) / (2 * Math.PI * WHEEL_RADIUS) * 60;
  return clamp(Math.max(850 + throttle * 420, wheelRpm * ratios[clamp(gear, 1, 6) - 1] * FINAL_DRIVE), 850, 6600);
}
/** Gear thresholds have hysteresis; the controller additionally enforces shift dwell time. */
export function automaticGear(speed: number, gear: number, throttle: number): number {
  const rpm = engineRpm(speed, gear, throttle);
  if (gear < 6 && rpm > 3200 + throttle * 2100) return gear + 1;
  if (gear > 1 && rpm < 1450 + throttle * 350) return gear - 1;
  return gear;
}
/** Positive drive force per driven wheel (two rear wheels).
 * A broad torque curve and power ceiling avoid unrealistic high-speed acceleration.
 */
export function driveForce(speed: number, gear: number, throttle: number): number {
  const v = Math.abs(speed);
  const rpm = engineRpm(v, gear, throttle);
  const torque = 260 * (0.78 + 0.22 * Math.max(0, 1 - Math.abs(rpm - 3500) / 3500));
  const wheelForce = torque * ratios[clamp(gear, 1, 6) - 1] * FINAL_DRIVE * 0.88 / WHEEL_RADIUS / 2;
  const powerLimit = 125000 / Math.max(v, 1) / 2;
  const governor = clamp((MAX_SPEED - v) / (5 / 3.6), 0, 1);
  return clamp(throttle, 0, 1) * Math.min(3500, wheelForce, powerLimit) * governor;
}
/** Rolling resistance and aerodynamic drag in newtons, opposing planar velocity. */
export function resistanceForce(speed: number, offroad: boolean, coasting: boolean): number {
  const v = Math.abs(speed);
  const rolling = VEHICLE_MASS * 9.81 * (offroad ? 0.065 : 0.012);
  return (rolling + (coasting ? 180 : 0)) * Math.min(1, v / 0.5) + 0.40 * v * v;
}
/** Rapier's brake parameter is a per-wheel impulse limit (N·s), not a force.
 * Target 7.5 m/s² at full pedal with 60% front brake bias.
 */
export function brakeImpulse(pedal: number, front: boolean, dt = STEP): number {
  return clamp(pedal, 0, 1) * VEHICLE_MASS * 7.5 * (front ? 0.6 : 0.4) / 2 * dt;
}
