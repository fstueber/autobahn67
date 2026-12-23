import { networkDriveArea } from './travel-network.ts';
import { cityFlyoverAt, cityParkingAt, cityRoad } from './city.ts';
import { cityStationGarageAt, stationRecovery } from './city-station.ts';
import { garageExitAtOffset, garageExitRecovery } from './garage-exit.ts';
import { garageAtOffset, garageRecoveryArea, garageApproachAtOffset } from './garage.ts';
import { onBridge, onInterchangeRamp, interchangeRecoveryArea, countryRoad } from './interchange.ts';
import { ruralAt, ruralBands, ruralPaved, ruralCenter, scenicBand, VILLAGE_SIDE_REACH } from './rural-road.ts';
import { ROAD_HALF, SHOULDER_WIDTH, OPPOSITE_CENTER, roadCenter, roadSlope } from './driving.ts';

/** A deterministic, connected motorway/service-road network in global progress
 * coordinates. The first junction is close to the starting point; subsequent
 * junctions repeat in both directions of world streaming. Both carriageways have independent service roads.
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
  if (section && right !== undefined && offset > section.right && offset <= right) return true;
  const opposite = oppositeServiceSection(progress);
  return !!opposite && offset < opposite.left && offset >= oppositeServicePavedLeft(progress)!;
}
/** Recovery must not teleport a driver legitimately using the wider forecourt. */
export function outsideRecoveryBounds(progress: number, offset: number): boolean {
  if (offset < OPPOSITE_CENTER && oppositeServiceSection(progress) && offset >= oppositeOuterRailOffset(progress)-5) return false;
  if (garageExitRecovery(progress,offset) || garageRecoveryArea(progress,offset) || interchangeRecoveryArea(progress, offset) || stationRecovery(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress)))) return false;
  if(Math.abs(offset)>1050&&networkDriveArea(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress)),14))return false;
  const rural = ruralAt(progress);
  if (rural) { const scenic=scenicBand(progress,rural); if(scenic&&offset>=scenic[0]-22&&offset<=scenic[1]+22)return false; const [left,right]=ruralBands(progress,rural); if(offset>=left[0]-22&&offset<=right[1]+22)return false; if(Math.abs(progress-rural.village)<=12&&Math.abs(offset-ruralCenter(progress,rural))<=VILLAGE_SIDE_REACH+8)return false; }
  return offset < -45 || offset > Math.max(45, outerRailOffset(progress) + 5);
}
/** Classify the actual paved surfaces, including the shoulder, ramps and the
 * other carriageway. Grass between the separated roads is not paved. */
export function roadSurface(progress: number, offset: number, height = .65): 'motorway' | 'opposite' | 'service' | 'rural' | 'interchange' | 'garage' | 'grass' {
  if (garageAtOffset(progress,offset,height)) return 'garage';
  const exit=garageExitAtOffset(progress,offset,height);
  if(exit&&!exit.surface)return 'garage';
  if (cityStationGarageAt(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress)),height)) return 'garage';
  if (cityParkingAt(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress)),height)) return 'interchange';
  if (cityFlyoverAt(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress)),height)) return 'interchange';
  if (height > 1.3 && onBridge(progress, offset, height)) return 'interchange';
  if (offset >= -ROAD_HALF - 1 && offset <= ROAD_HALF + SHOULDER_WIDTH) return 'motorway';
  if (offset >= OPPOSITE_CENTER - ROAD_HALF - 3 && offset <= OPPOSITE_CENTER + ROAD_HALF + 1) return 'opposite';
  const section = serviceSection(progress);
  if (section && offset >= section.left && offset <= servicePavedRight(progress)!) return 'service';
  const opposite = oppositeServiceSection(progress);
  if (opposite && offset >= oppositeServicePavedLeft(progress)! && offset <= opposite.right) return 'service';
  if(exit?.surface)return 'interchange';
  if(cityRoad(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress))))return 'interchange';
  if(Math.abs(offset)>1050&&networkDriveArea(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress))))return 'interchange';
  if (ruralPaved(progress,offset) || garageApproachAtOffset(progress,offset)) return 'rural';
  if (countryRoad(progress,offset)) return 'interchange';
  if (onInterchangeRamp(progress, offset) || onBridge(progress, offset, height)) return 'interchange';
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
export interface NetworkSign { progress: number; offset: number; direction?: 1 | -1; kind: 'exit' | 'exit-now' | 'service' | 'merge' }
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

/** Integer station IDs address the original carriageway; half-integers address
 * the independent opposite-side station in the same longitudinal interval. */
export function stationDirection(id: number): 1 | -1 { return Number.isInteger(id) ? 1 : -1; }
export function stationStart(id: number): number {
  const j = junction(Math.floor(id));
  return stationDirection(id) === 1 ? j.serviceStart : j.serviceEnd;
}
export function stationProgress(id: number, local: number): number { return stationStart(id) + stationDirection(id)*local; }
export function stationDistance(id: number, progress: number): number { return stationDirection(id)*(progress-stationStart(id)); }
export function stationWorldOffset(id: number, local: number): number { return stationDirection(id) === 1 ? local : OPPOSITE_CENTER-local; }
export function stationLocalOffset(id: number, offset: number): number { return stationWorldOffset(id,offset); }
export function oppositeServiceSection(progress: number): ServiceSection | undefined {
  const j=junctionAt(progress); if(!j)return;
  const s=serviceSection(j.exit+j.merge-progress)!;
  return {junction:{id:j.id+.5,exit:j.merge,serviceStart:j.serviceEnd,serviceEnd:j.serviceStart,merge:j.exit},phase:s.phase,
    center:OPPOSITE_CENTER-s.center,left:OPPOSITE_CENTER-s.right,right:OPPOSITE_CENTER-s.left};
}
export function oppositeServicePavedLeft(progress: number): number | undefined {
  const j=junctionAt(progress); if(!j)return;
  return OPPOSITE_CENTER-servicePavedRight(j.exit+j.merge-progress)!;
}
export function oppositeOuterRailOffset(progress: number): number {
  return (oppositeServicePavedLeft(progress) ?? (OPPOSITE_CENTER-ROAD_HALF-SHOULDER_WIDTH))-.5;
}
export function oppositeSeparatedAt(progress: number): boolean {
  const j=junctionAt(progress);return !!j&&separatedAt(j.exit+j.merge-progress);
}
export function stationAt(progress: number, offset: number): number | undefined {
  const j=junctionAt(progress);if(!j||!isForecourt(progress,offset))return;
  return offset<OPPOSITE_CENTER?j.id+.5:j.id;
}
export function oppositeNetworkSigns(start: number, end: number): NetworkSign[] {
  const result: NetworkSign[]=[];
  for(let id=Math.floor((start-FIRST_EXIT-JUNCTION_LENGTH-240)/SERVICE_INTERVAL);id<=Math.floor((end-FIRST_EXIT)/SERVICE_INTERVAL);id++) {
    const j=junction(id);
    for(const s of networkSigns(j.exit-200,j.merge+1)) {
      const p=j.exit+j.merge-s.progress;
      if(p>=start&&p<end)result.push({...s,progress:p,offset:OPPOSITE_CENTER-s.offset,direction:-1});
    }
  }
  return result.sort((a,b)=>a.progress-b.progress);
}
