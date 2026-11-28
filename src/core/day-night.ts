import { weatherProfile, type WeatherProfile, type WeatherConditions, type WeatherSettings } from './weather.ts';

export const CLOCK_KEY = 'autobahn-unlimited.clock.v1';
export const CLOCK_RATES = [30, 60, 120] as const;
export type ClockRate = typeof CLOCK_RATES[number];
export interface DrivingClock { automatic: boolean; minute: number; rate: ClockRate }
const DAY = 1440;
export function wrapMinute(value: number): number {
  return Number.isFinite(value) ? ((value % DAY) + DAY) % DAY : 720;
}
export function parseClock(raw: string | null): DrivingClock {
  try {
    const v = JSON.parse(raw ?? 'null');
    return { automatic: v?.automatic === true, minute: typeof v?.minute === 'number' ? wrapMinute(v.minute) : 720,
      rate: v?.rate === 30 || v?.rate === 120 ? v.rate : 60 };
  } catch { return { automatic: false, minute: 720, rate: 60 }; }
}
/** Advance only by elapsed active simulation time, not wall-clock time. */
export function advanceClock(clock: DrivingClock, seconds: number): void {
  if (clock.automatic && Number.isFinite(seconds) && seconds > 0)
    clock.minute = wrapMinute(clock.minute + seconds * clock.rate / 60);
}
export function clockText(minute: number): string {
  const m = Math.floor(wrapMinute(minute));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
export function parseClockTime(value: string): number | undefined {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t);
}
export function mixColor(a: number, b: number, t: number): number {
  return (Math.round(mix((a >> 16)&255,(b >> 16)&255,t)) << 16) |
    (Math.round(mix((a >> 8)&255,(b >> 8)&255,t)) << 8) | Math.round(mix(a&255,b&255,t));
}
export interface SolarState {
  daylight: number; direct: number; twilight: number;
  sun: readonly [number, number, number]; moon: readonly [number, number, number];
  phase: 'Daylight' | 'Sunrise' | 'Sunset' | 'Darkness';
}
/** Fictional equinox: sunrise at 06:00 and sunset at 18:00. World X is east/west. */
export function solarState(minute: number): SolarState {
  const m = wrapMinute(minute), angle = (m - 360) * Math.PI / 720;
  const elevation = Math.sin(angle);
  const daylight = smooth(-.23,.26,elevation), direct = smooth(-.035,.40,elevation);
  const twilight = (1-smooth(.02,.32,Math.abs(elevation))) * smooth(-.25,-.10,elevation);
  const sun = [-Math.cos(angle), elevation * .85, -elevation * .36] as const;
  const moon = [-sun[0],-sun[1],-sun[2]] as const;
  return { daylight, direct, twilight, sun, moon,
    phase: elevation > .26 ? 'Daylight' : elevation < -.23 ? 'Darkness' : m < 720 ? 'Sunrise' : 'Sunset' };
}
export function cycleWeatherProfile(settings: Readonly<WeatherSettings>, solar: SolarState, conditions?: Readonly<WeatherConditions>): WeatherProfile {
  const day = weatherProfile({ ...settings, daylight: 'day' }, conditions);
  const night = weatherProfile({ ...settings, daylight: 'night' }, conditions);
  const t = solar.daylight;
  const horizon = mixColor(night.fogColor, day.fogColor, t);
  return { ...day, night: t < .35,
    fogColor: mixColor(horizon, 0xe5a17b, solar.twilight * mix(.36,.13,day.intensity)),
    fogNear: mix(night.fogNear, day.fogNear,t), fogFar: mix(night.fogFar, day.fogFar,t),
    hemisphere: mix(night.hemisphere,day.hemisphere,t), sunlight: day.sunlight * solar.direct,
    markingColor: mixColor(night.markingColor,day.markingColor,t) };
}
