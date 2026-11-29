import { ruralAt, ruralBands, ruralPaved, ruralCenter, VILLAGE_SIDE_REACH } from './rural-road.ts';
import { ROAD_HALF, SHOULDER_WIDTH, OPPOSITE_CENTER } from './driving.ts';

/** A deterministic, connected motorway/service-road network in global progress
 * coordinates. The first junction is close to the starting point; subsequent
 * junctions repeat in both directions of world streaming. Only the player's
 * forward carriageway has service roads in this iteration.
 */
export const SERVICE_INTERVAL = 4800;
export const FIRST_EXIT = 800;
export const RAMP_LENGTH = 200;
export const SERVICE_LENGTH = 320;
export const JUNCTION_LENGTH = 2 * RAMP_LENGTH + SERVICE_LENGTH;
export const SERVICE_CENTER = 30;
export const SERVICE_HALF = 2.25;
/** The forecourt widens the outside edge of the service road, not the motorway. */
export const FORECOURT_START = 16;
export const FORECOURT_END = 256;
export const FORECOURT_TAPER = 24;
export const FORECOURT_RIGHT = 74;
const ENTRY_CENTER = ROAD_HALF + SHOULDER_WIDTH - SERVICE_HALF;
export const MAIN_RIGHT_RAIL = ROAD_HALF + 3.5;

export interface RoadJunction { id: number; exit: number; serviceStart: number; serviceEnd: number; merge: number }
export interface ServiceSection { junction: RoadJunction; phase: 'exit' | 'service' | 'entry'; center: number; left: number; right: number }

export function junction(id: number): RoadJunction {
  const exit = FIRST_EXIT + id * SERVICE_INTERVAL;
  return { id, exit, serviceStart: exit + RAMP_LENGTH, serviceEnd: exit + RAMP_LENGTH + SERVICE_LENGTH, merge: exit + JUNCTION_LENGTH };
}
export function junctionAt(progress: number): RoadJunction | undefined {
  if (!Number.isFinite(progress)) return;
  const j = junction(Math.floor((progress - FIRST_EXIT) / SERVICE_INTERVAL));
  if (progress <= j.merge) return j;
}
/** C2-continuous lateral transition: no sudden tangent or curvature changes. */
function smoother(t: number): number { return t ** 3 * (10 + t * (-15 + 6 * t)); }
export function serviceSection(progress: number): ServiceSection | undefined {
  const j = junctionAt(progress);
  if (!j) return;
  const phase = progress < j.serviceStart ? 'exit' : progress > j.serviceEnd ? 'entry' : 'service';
  const t = phase === 'exit' ? (progress - j.exit) / RAMP_LENGTH : phase === 'entry' ? (j.merge - progress) / RAMP_LENGTH : 1;
  const center = ENTRY_CENTER + (SERVICE_CENTER - ENTRY_CENTER) * smoother(t);
  return { junction: j, phase, center, left: Math.max(ROAD_HALF, center - SERVICE_HALF), right: center + SERVICE_HALF };
}
/** Shared paved outside edge and rail alignment, sampled on the road grid. */
export function servicePavedRight(progress: number): number | undefined {
  const section = serviceSection(progress);
  if (!section) return;
  const d = progress - section.junction.serviceStart;
  const t = Math.max(0, Math.min(1, (d - FORECOURT_START) / FORECOURT_TAPER, (FORECOURT_END - d) / FORECOURT_TAPER));
  return section.right + (FORECOURT_RIGHT - section.right) * smoother(t);
}
export function isForecourt(progress: number, offset: number): boolean {
  const section = serviceSection(progress), right = servicePavedRight(progress);
  return !!section && right !== undefined && offset > section.right && offset <= right;
}
/** Recovery must not teleport a driver legitimately using the wider forecourt. */
export function outsideRecoveryBounds(progress: number, offset: number): boolean {
  const rural = ruralAt(progress);
  if (rural) { const [left,right]=ruralBands(progress,rural); if(offset>=left[0]-22&&offset<=right[1]+22)return false; if(Math.abs(progress-rural.village)<=12&&Math.abs(offset-ruralCenter(progress,rural))<=VILLAGE_SIDE_REACH+8)return false; }
  return offset < -45 || offset > Math.max(45, outerRailOffset(progress) + 5);
}
/** Classify the actual paved surfaces, including the shoulder, ramps and the
 * other carriageway. Grass between the separated roads is not paved. */
export function roadSurface(progress: number, offset: number): 'motorway' | 'opposite' | 'service' | 'rural' | 'grass' {
  if (offset >= -ROAD_HALF - 1 && offset <= ROAD_HALF + SHOULDER_WIDTH) return 'motorway';
  if (offset >= OPPOSITE_CENTER - ROAD_HALF - 1 && offset <= OPPOSITE_CENTER + ROAD_HALF + 3) return 'opposite';
  const section = serviceSection(progress);
  if (section && offset >= section.left && offset <= servicePavedRight(progress)!) return 'service';
  if (ruralPaved(progress,offset)) return 'rural';
  return 'grass';
}
/** Outer rail remains continuous, following the ramp and service road. */
export function outerRailOffset(progress: number): number {
  const section = serviceSection(progress);
  return section ? servicePavedRight(progress)! + .5 : MAIN_RIGHT_RAIL;
}
/** Only restore the motorway rail once there is room for both rails and a
 * meaningful separating verge. Both junction openings remain unobstructed. */
export function separatedAt(progress: number): boolean {
  const s = serviceSection(progress);
  return !!s && s.left >= MAIN_RIGHT_RAIL + 2;
}
export interface NetworkSign { progress: number; offset: number; kind: 'exit' | 'exit-now' | 'service' | 'merge' }
/** Half-open streaming interval; each sign belongs to exactly one chunk. */
export function networkSigns(start: number, end: number): NetworkSign[] {
  const result: NetworkSign[] = [];
  for (let i = Math.floor((start - FIRST_EXIT - JUNCTION_LENGTH) / SERVICE_INTERVAL); i <= Math.floor((end - FIRST_EXIT + 240) / SERVICE_INTERVAL); i++) {
    const j = junction(i);
    const signs: NetworkSign[] = [
      { progress: j.exit - 200, offset: MAIN_RIGHT_RAIL + 3, kind: 'exit' },
      { progress: j.exit + 16, offset: outerRailOffset(j.exit + 16) + 3, kind: 'exit-now' },
      { progress: j.serviceStart + 24, offset: outerRailOffset(j.serviceStart + 24) + 3, kind: 'service' },
      { progress: j.serviceEnd - 64, offset: outerRailOffset(j.serviceStart + 24) + 3, kind: 'merge' }
    ];
    result.push(...signs.filter(s => s.progress >= start && s.progress < end));
  }
  return result;
}
