import { weatherFraction } from './weather.ts';
import { clamp } from './driving.ts';
import type { TrafficVehicle } from '../traffic/traffic.ts';

export const MAX_WET_VEHICLES = 12;
export const MAX_SPRAY_PER_VEHICLE = 32;
export const WET_EFFECT_RADIUS = 110;

/** Separate cabin rainfall and rolling-water hiss; rain is audible at rest. */
export function wetAudioMix(raining: boolean, speedKmh: number, offroad: boolean, intensity = Number(raining), wetness = Number(raining)) {
  const speed = clamp(Number.isFinite(speedKmh) ? Math.abs(speedKmh) / 190 : 0, 0, 1);
  return { rain: weatherFraction(intensity) * (.075 + .045 * speed),
    tire: !offroad ? weatherFraction(wetness) * .16 * Math.sqrt(speed) : 0,
    tireCutoff: 900 + 1800 * speed };
}

/** Both carriageways, nearest first; independent of rendering and floating origin. */
export function wetTraffic(vehicles: readonly TrafficVehicle[], progress: number, scale: number): TrafficVehicle[] {
  if (!Number.isFinite(progress)) return [];
  const quality = clamp(Number.isFinite(scale) ? scale : 1, .4, 1);
  return vehicles.filter(v => v.groundY === undefined && Number.isFinite(v.progress) && Number.isFinite(v.speed) && Math.abs(v.progress - progress) <= WET_EFFECT_RADIUS)
    .sort((a, b) => Math.abs(a.progress - progress) - Math.abs(b.progress - progress) || a.id.localeCompare(b.id))
    .slice(0, Math.round(MAX_WET_VEHICLES * quality));
}

export function sprayCount(speed: number, truck: boolean, scale: number): number {
  if (!Number.isFinite(speed) || speed <= 2) return 0;
  return Math.round((truck ? MAX_SPRAY_PER_VEHICLE : 20) * clamp((speed - 2) / 28, 0, 1) * clamp(Number.isFinite(scale) ? scale : 1, .4, 1));
}

/** Analytic spray in chassis-local metres (+Z is behind). No particle history,
 * so teleports, newly spawned vehicles and floating-origin shifts leave no trails. */
export function sprayPoint(index: number, phase: number, speed: number, truck: boolean) {
  const age = ((phase * .9 + index * .61803398875) % 1 + 1) % 1;
  const side = index % 2 === 0 ? -1 : 1;
  const scatter = Math.sin(index * 19.13 + age * 3);
  const spread = truck ? 1.1 : .75;
  return { x: side * spread + scatter * age * (truck ? 1.1 : .65),
    y: .16 + Math.sin(age * Math.PI) * (truck ? 1.3 : .75),
    z: (truck ? 6.3 : 1.45) + age * (2 + clamp(speed, 0, 55) * .26),
    brightness: .25 + .75 * (1 - age) ** 2 };
}
