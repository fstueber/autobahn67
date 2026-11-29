import type { Precipitation, WeatherConditions } from './weather.ts';
import { fixedWeather, weatherFraction } from './weather.ts';

export const DYNAMIC_WEATHER_KEY = 'autobahn-unlimited.dynamic-weather.v1';
const DEFAULT_SEED = 2048;
const LEVELS = [0, .45, 1] as const;
export interface DynamicWeather extends WeatherConditions {
  target: number;
  remaining: number;
  seed: number;
}
/** Persist the random stream as well as the current episode. No wall clock. */
export function parseDynamicWeather(raw: string | null, seed = DEFAULT_SEED): DynamicWeather {
  const initial = { intensity: 0, wetness: 0, target: 0, remaining: 75, seed: seed >>> 0 || DEFAULT_SEED };
  try {
    const v = JSON.parse(raw ?? 'null');
    if (!v || !LEVELS.includes(v.target) || !Number.isFinite(v.remaining) || v.remaining < 0 || v.remaining > 180 || !Number.isInteger(v.seed) || v.seed <= 0 || v.seed > 0xffffffff || !Number.isFinite(v.intensity) || !Number.isFinite(v.wetness)) return initial;
    return { intensity: weatherFraction(v.intensity), wetness: weatherFraction(v.wetness), target: v.target, remaining: v.remaining, seed: v.seed };
  } catch { return initial; }
}
function random(state: DynamicWeather): number {
  let x = state.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  state.seed = x >>> 0; return state.seed / 4294967296;
}
/** Fixed presets deliberately apply immediately. Auto starts from the actual surface. */
export function selectPrecipitation(state: DynamicWeather, mode: Precipitation): void {
  if (mode === 'auto') {
    state.target = state.intensity >= .73 ? 1 : state.intensity >= .2 ? .45 : 0;
    state.remaining = 75;
  } else {
    const fixed = fixedWeather(mode);
    state.intensity = state.target = fixed.intensity; state.wetness = fixed.wetness;
    state.remaining = 75;
  }
}
function approach(value: number, target: number, amount: number): number {
  return value < target ? Math.min(target, value + amount) : Math.max(target, value - amount);
}
/** Active simulation seconds. Short substeps avoid skipping episode boundaries. */
export function advanceWeather(state: DynamicWeather, seconds: number): void {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  let remaining = Math.min(seconds, 3600);
  while (remaining > 1e-9) {
    if (state.remaining <= 1e-9) {
      // Clear -> light rain; heavy rain -> light rain; light rain -> either.
      state.target = state.target === 0 || state.target === 1 ? .45 : random(state) < .65 ? 0 : 1;
      state.remaining = 60 + random(state) * 120;
    }
    const dt = Math.min(remaining, state.remaining, 1/60);
    state.intensity = approach(state.intensity, state.target, dt / 18);
    // Water remains after rain stops; light rain saturates more slowly.
    state.wetness = weatherFraction(state.wetness + dt * (state.intensity > .01 ? state.intensity / 35 : -1 / 100));
    state.remaining -= dt; remaining -= dt;
  }
}
export function weatherDescription(state: WeatherConditions): string {
  const rain = state.intensity < .01 ? 'Clear' : state.intensity < .25 ? 'Drizzle' : state.intensity < .73 ? 'Light rain' : 'Heavy rain';
  const road = state.wetness < .01 ? 'dry road' : state.intensity < .01 ? 'drying road' : state.wetness < .35 ? 'damp road' : 'wet road';
  return `${rain} · ${road}`;
}
