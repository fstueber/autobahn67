/** Independent, locally selected driving conditions. No wall-clock or network dependency. */
export type Daylight = 'day' | 'night';
export type Precipitation = 'clear' | 'rain' | 'heavy' | 'auto';
export interface WeatherSettings { daylight: Daylight; precipitation: Precipitation }
export const DEFAULT_WEATHER: Readonly<WeatherSettings> = { daylight: 'day', precipitation: 'clear' };
export const WEATHER_KEY = 'autobahn-unlimited.weather.v1';
export function parseWeather(raw: string | null): WeatherSettings {
  try {
    const value = JSON.parse(raw ?? 'null');
    return { daylight: value?.daylight === 'night' ? 'night' : 'day', precipitation: value?.precipitation === 'rain' || value?.precipitation === 'heavy' || value?.precipitation === 'auto' ? value.precipitation : 'clear' };
  } catch { return { ...DEFAULT_WEATHER }; }
}
export interface WeatherConditions { intensity: number; wetness: number }
/** Fixed rain is moderate; heavy rain uses the full automatic-weather envelope. */
export function fixedWeather(mode: Precipitation): WeatherConditions {
  return mode === 'heavy' ? { intensity: 1, wetness: 1 } : mode === 'rain' ? { intensity: .45, wetness: .75 } : { intensity: 0, wetness: 0 };
}
export const weatherFraction = (v: number): number => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
const mix = (a: number, b: number, t: number) => a + (b-a)*t;
function blendColor(a: number, b: number, t: number): number {
  return (Math.round(mix(a>>16,b>>16,t)) << 16) | (Math.round(mix((a>>8)&255,(b>>8)&255,t)) << 8) | Math.round(mix(a&255,b&255,t));
}
export interface WeatherProfile extends WeatherConditions {
  night: boolean; rain: boolean; fogColor: number; fogNear: number; fogFar: number;
  hemisphere: number; sunlight: number; grip: number; braking: number;
  roadColor: number; shoulderColor: number; markingColor: number;
}
export function weatherProfile(settings: Readonly<WeatherSettings>, conditions?: Readonly<WeatherConditions>): WeatherProfile {
  const night = settings.daylight === 'night', fixed = fixedWeather(settings.precipitation);
  const intensity = weatherFraction(conditions?.intensity ?? fixed.intensity), wetness = weatherFraction(conditions?.wetness ?? fixed.wetness);
  return {
    night, rain: intensity > 0, intensity, wetness,
    fogColor: blendColor(night ? 0x101a30 : 0xc2d7df, night ? 0x18212d : 0x8797a3, intensity),
    fogNear: mix(night ? 90 : 220, 22, intensity), fogFar: mix(night ? 420 : 780, 190, intensity),
    hemisphere: mix(night ? .24 : 1.6, night ? .19 : 1.25, intensity),
    sunlight: night ? 0 : mix(2.2, .35, intensity),
    grip: mix(1, .68, wetness), braking: mix(1, .72, wetness),
    roadColor: blendColor(0xb4b4b4, 0x858e98, wetness), shoulderColor: blendColor(0xd1d1d1, 0x9aa1a8, wetness),
    markingColor: night ? 0x8d969c : blendColor(0xe9ece6, 0xc3c9cc, intensity),
  };
}
/** The parking/selector hold retains its stationary holding force. */
export function weatherBrakeFactor(profile: WeatherProfile, held: boolean): number {
  return held ? 1 : profile.braking;
}
