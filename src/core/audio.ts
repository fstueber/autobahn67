import { clamp } from './driving.ts';
import { parseMusicTrack } from './music.ts';
import type { MusicTrack } from './music.ts';

export interface AudioSettings { muted: boolean; master: number; engine: number; traffic: number; effects: number; music: MusicTrack; musicVolume: number }
export const DEFAULT_AUDIO: Readonly<AudioSettings> = { muted: false, master: .55, engine: .7, traffic: .55, effects: .55, music: 'off', musicVolume: .35 };
const unit = (v: unknown, fallback = 0): number => typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : fallback;
/** Validate each preference independently; old or blocked storage never prevents driving. */
export function parseAudioSettings(raw: string | null): AudioSettings {
  try {
    const v = JSON.parse(raw ?? 'null');
    return { muted: v?.muted === true, master: unit(v?.master, DEFAULT_AUDIO.master), engine: unit(v?.engine, DEFAULT_AUDIO.engine), traffic: unit(v?.traffic, DEFAULT_AUDIO.traffic), effects: unit(v?.effects, DEFAULT_AUDIO.effects), music: parseMusicTrack(v?.music), musicVolume: unit(v?.musicVolume, DEFAULT_AUDIO.musicVolume) };
  } catch { return { ...DEFAULT_AUDIO }; }
}
export interface EngineSample { rpm: number; speed: number; throttle: number; offroad: boolean; gear: number }
export interface EngineMix { frequency: number; engine: number; cutoff: number; wind: number; road: number; roadCutoff: number }
/** Four-cylinder, four-stroke firing rate (two firing events per crankshaft revolution).
 * Gains are intentionally conservative; speed is expressed in km/h here. */
export function engineMix(sample: EngineSample): EngineMix {
  const rpm = clamp(Number.isFinite(sample.rpm) ? sample.rpm : 850, 700, 6600);
  const speed = clamp(Number.isFinite(sample.speed) ? sample.speed / 190 : 0, 0, 1);
  const load = unit(sample.throttle);
  return { frequency: rpm / 30, engine: sample.rpm === 0 ? 0 : .10 + .12 * load + .035 * (rpm / 6600), cutoff: 250 + rpm * .17 + load * 450,
    wind: .18 * speed ** 1.7, road: (.10 + (sample.offroad ? .13 : 0)) * Math.sqrt(speed), roadCutoff: sample.offroad ? 420 : 950 };
}
export interface Listener { x: number; z: number; vx: number; vz: number; rightX: number; rightZ: number }
export interface SoundVehicle { id: string; x: number; z: number; vx: number; vz: number; speed: number; truck: boolean; acceleration: number }
export interface TrafficSound { id: string; distance: number; pan: number; doppler: number; frequency: number; gain: number; cutoff: number }
export const AUDIO_RADIUS = 100, MAX_AUDIO_VOICES = 6;
/** Speed-of-sound approximation with bounded Doppler shift. Positive radial velocity means approaching. */
export function dopplerFactor(listenerToward: number, sourceToward: number): number {
  const c = 343;
  return clamp((c + clamp(listenerToward, -90, 90)) / (c - clamp(sourceToward, -90, 90)), .65, 1.55);
}
export function trafficSound(listener: Listener, source: SoundVehicle): TrafficSound | null {
  if (![listener.x, listener.z, listener.vx, listener.vz, listener.rightX, listener.rightZ, source.x, source.z, source.vx, source.vz, source.speed, source.acceleration].every(Number.isFinite)) return null;
  const dx = source.x - listener.x, dz = source.z - listener.z, distance = Math.hypot(dx, dz);
  if (distance >= AUDIO_RADIUS) return null;
  const ux = dx / Math.max(distance, .5), uz = dz / Math.max(distance, .5);
  const doppler = dopplerFactor(listener.vx * ux + listener.vz * uz, -(source.vx * ux + source.vz * uz));
  const pan = clamp(ux * listener.rightX + uz * listener.rightZ, -1, 1);
  const fade = (1 - (distance / AUDIO_RADIUS) ** 2) ** 2;
  const gain = (source.truck ? .22 : .15) * fade / (1 + (distance / 12) ** 2);
  const frequency = (source.truck ? 32 + source.speed * 1.15 : 43 + source.speed * 2.1) * doppler;
  return { id: source.id, distance, pan, doppler, gain, frequency, cutoff: (source.truck ? 260 : 520) + clamp(source.acceleration, 0, 3) * 90 };
}
/** Nearest audible sources, with a stable tie-breaker. Never allocate voices per traffic vehicle. */
export function selectTrafficSounds(listener: Listener, sources: readonly SoundVehicle[]): TrafficSound[] {
  return sources.map(source => trafficSound(listener, source)).filter((s): s is TrafficSound => s !== null)
    .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id)).slice(0, MAX_AUDIO_VOICES);
}
