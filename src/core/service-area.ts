import { kioskBoxes, kioskPoint, kioskPose } from './kiosk.ts';
import { roadSlope } from './driving.ts';
import { roadX } from './guardrails.ts';
import { FIRST_EXIT, SERVICE_INTERVAL, RAMP_LENGTH, FORECOURT_START, FORECOURT_END, SERVICE_LENGTH, stationProgress, stationWorldOffset, stationDirection } from './road-network.ts';

/** All dimensions are metres. Global progress grows along -Z. Both renderer
 * and physics use the same world-space pose; decorations are non-solid. */
export interface FacilityBox {
  id: string; progress: number; x: number; y: number; yaw: number;
  width: number; height: number; length: number; color: number; solid: boolean;
}
export interface FuelBay { id: string; progress: number; x: number; yaw: number; width: number; length: number }
export type RepairBay = FuelBay;
export interface FacilitySign { progress: number; x: number; y: number; yaw: number; width: number; height: number; text: string }
export interface ServiceArea { id: number; boxes: FacilityBox[]; bays: FuelBay[]; repairBays: RepairBay[]; carParking: FuelBay[]; truckParking: FuelBay[]; signs: FacilitySign[] }
export const STATION_MAX_SOLIDS = 32;
export const STATION_PAIR_MAX_SOLIDS = 2 * STATION_MAX_SOLIDS;
/** Enumerate intersecting station footprints; both carriageways. */
export function serviceAreaIds(from: number, to: number): number[] {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return [];
  const first = Math.ceil((from - FIRST_EXIT - RAMP_LENGTH - FORECOURT_END) / SERVICE_INTERVAL);
  const last = Math.floor((to - FIRST_EXIT - RAMP_LENGTH - FORECOURT_START) / SERVICE_INTERVAL);
  const reverseFirst=Math.ceil((from-FIRST_EXIT-RAMP_LENGTH-SERVICE_LENGTH+FORECOURT_START)/SERVICE_INTERVAL);
  const reverseLast=Math.floor((to-FIRST_EXIT-RAMP_LENGTH-SERVICE_LENGTH+FORECOURT_END)/SERVICE_INTERVAL);
  return [...Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i),
    ...Array.from({length:Math.max(0,reverseLast-reverseFirst+1)},(_,i)=>reverseFirst+i+.5)].sort((a,b)=>a-b);
}
/** Shared bay geometry, independent of visual facility generation. */
function makeFuelBay(id: number, d: number, side: number): FuelBay {
  const progress = stationProgress(id,d);
  return { id: `${id}:pump-${d}:${side}`, progress, x: roadX(progress, stationWorldOffset(id,49 + side * 4.4)),
    yaw: -Math.atan(roadSlope(progress)) + (stationDirection(id)===-1?Math.PI:0), width: 3.6, length: 8 };
}
function fuelBays(id: number): FuelBay[] {
  return [144,160,176].flatMap(d => [-1,1].map(side => makeFuelBay(id,d,side)));
}
/** Workshop bays face the open end of a drive-in garage. */
function repairBays(id: number): RepairBay[] {
  const progress = stationProgress(id,217);
  return [62,68].map((offset, i) => ({ id: `${id}:repair-${i+1}`, progress,
    x: roadX(progress, stationWorldOffset(id,offset)), yaw: -Math.atan(roadSlope(progress)) + (stationDirection(id)===-1?Math.PI:0), width: 4, length: 8 }));
}
/** Roof geometry is shared by the facility meshes, colliders and rain shelter.
 * Keep the actual rotated world-space boxes, not a separate approximate bay area. */
export function serviceAreaRoofs(id: number): readonly [FacilityBox, FacilityBox] {
  const roof = (name: string, d: number, offset: number, y: number, width: number, height: number, length: number, color: number): FacilityBox => {
    const progress = stationProgress(id,d);
    return { id: `${id}:${name}`, progress, x: roadX(progress, stationWorldOffset(id,offset)), yaw: -Math.atan(roadSlope(progress)) + (stationDirection(id)===-1?Math.PI:0),
      y, width, height, length, color, solid: true };
  };
  return [roof('canopy', 160, 49, 5.25, 17, .65, 52, 0xe4e5dc),
    roof('workshop-roof', 218, 65, 4.5, 12.4, .4, 26.4, 0x43535a)];
}
/** Stable layout for each station; no external assets or random geometry. */
export function serviceArea(id: number): ServiceArea {
  const boxes: FacilityBox[] = [], bays: FuelBay[] = [], signs: FacilitySign[] = [];
  const pose = (d: number, offset: number) => {
    const progress = stationProgress(id,d);
    return { progress, x: roadX(progress, stationWorldOffset(id,offset)), yaw: -Math.atan(roadSlope(progress)) + (stationDirection(id)===-1?Math.PI:0) };
  };
  const box = (name: string, d: number, offset: number, y: number, width: number, height: number, length: number, color: number, solid = false) =>
    boxes.push({ id: `${id}:${name}`, ...pose(d, offset), y, width, height, length, color, solid });
  const line = (name: string, d: number, offset: number, width: number, length: number, color = 0xf1eee0) =>
    box(name, d, offset, .045, width, .012, length, color);
  // The canopy is high enough for trucks. Its supports, pumps and shop are
  // physical; markings, glazing and fascia are visual-only details.
  const [canopy, workshopRoof] = serviceAreaRoofs(id);
  boxes.push(canopy);
  box('canopy-fascia', 160, 49, 5.56, 17.1, .22, 52.1, 0x127a89);
  for (const d of [136, 184]) box(`column-${d}`, d, 49, 2.48, .65, 4.96, .65, 0xb3bdc1, true);
  for (const d of [144, 160, 176]) {
    box(`island-${d}`, d, 49, .16, 1.5, .32, 4.4, 0xb8bcb9, true);
    box(`pump-${d}`, d, 49, .94, .85, 1.65, .72, 0xe5ece8, true);
    box(`display-${d}`, d, 48.53, 1.32, .10, .42, .52, 0x233a46);
    box(`pump-band-${d}`, d, 49, .55, .89, .18, .76, 0x127a89);
    for (const side of [-1, 1]) {
      const offset = 49 + side * 4.4;
      const bay = makeFuelBay(id, d, side);
      bays.push(bay);
      for (const edge of [-1, 1]) line(`bay-${d}-${side}-${edge}`, d, offset + edge * 1.8, .12, 8, 0xe5c76e);
      for (const edge of [-1, 1]) line(`bay-end-${d}-${side}-${edge}`, d + edge * 4, offset, 3.6, .12, 0xe5c76e);
    }
  }
  boxes.push(...kioskBoxes(id));
  // Separate parking from the pump manoeuvring aisles. Car spaces are
  // perpendicular, truck spaces longitudinal with forward-only departure.
  const carParking = Array.from({ length: 6 }, (_, i): FuelBay => ({
    id: `${id}:car-park-${i}`, ...pose(60 + (i + .5) * 3.2, 65),
    yaw: -stationDirection(id)*Math.PI / 2, width: 3.2, length: 5.5
  }));
  for (let i = 0; i <= 6; i++) line(`car-line-${i}`, 60 + i * 3.2, 65, 5.5, .12);
  line('car-back', 69.6, 67.75, .12, 19.2);
  const truckParking = [41, 48].map((offset, i): FuelBay => ({
    id: `${id}:truck-park-${i}`, ...pose(93, offset), width: 3.8, length: 19
  }));
  for (const offset of [41,48]) {
    for (const edge of [-1, 1]) line(`truck-line-${offset}-${edge}`, 93, offset + edge * 1.9, .12, 19);
    for (const edge of [-1, 1]) line(`truck-end-${offset}-${edge}`, 93 + edge * 9.5, offset, 3.8, .12);
  }
  // Open front at d=205; three longitudinal walls and a rear wall define
  // two clear drive-in bays. The roof is solid but above the chassis.
  boxes.push(workshopRoof);
  for (const offset of [59,65,71]) box(`workshop-wall-${offset}`, 218, offset, 2.1, .4, 4.2, 26, 0xc6c9c5, true);
  box('workshop-back', 230.8, 65, 2.1, 12, 4.2, .4, 0xc6c9c5, true);
  box('workshop-header', 205, 65, 3.95, 12.4, .5, .45, 0x127a89);
  for (const offset of [62,68]) {
    for (const edge of [-1,1]) line(`repair-side-${offset}-${edge}`, 217, offset + edge * 2, .12, 8, 0x88d5ed);
    for (const edge of [-1,1]) line(`repair-end-${offset}-${edge}`, 217 + edge * 4, offset, 4, .12, 0x88d5ed);
  }
  signs.push({ ...pose(204.7, 65), y: 3.95, width: 9, height: .45, text: 'WERKSTATT' });
  // Short broken guidance markings leave both the through lane and apron open.
  for (let d = 108; d <= 216; d += 12) line(`guide-${d}`, d, 37, .12, 4);
  signs.push({ ...pose(133.7, 49), y: 5.28, width: 8, height: .62, text: 'TANKSTELLE' });
  signs.push({ ...pose(146.6, 66), y: 3.55, width: 8, height: .85, text: 'SHOP · BISTRO' });
  signs.push({ ...kioskPoint(id,-5.06,0), yaw:kioskPose(id).yaw-Math.PI/2,y:3.35,width:4,height:.65,text:'KIOSK' });
  return { id, boxes, bays, repairBays: repairBays(id), carParking, truckParking, signs };
}
/** Position and orientation in a bay's own coordinate frame. The entire
 * approximate car footprint must fit, with a small allowance for manoeuvring.
 * Heading is optional for navigation; future refuelling can enforce alignment.
 */
export function fuelBayAt(progress: number, x: number): FuelBay | undefined {
  for (const id of serviceAreaIds(progress - 5, progress + 5)) {
    // Only generate the six small bay records during position checks, not all
    // facility meshes and signs. The same stable layout is used by serviceArea.
    for (const bay of fuelBays(id)) {
      const dx = x - bay.x, dz = bay.progress - progress;
      const lateral = Math.cos(bay.yaw) * dx - Math.sin(bay.yaw) * dz;
      const longitudinal = Math.sin(bay.yaw) * dx + Math.cos(bay.yaw) * dz;
      if (Math.abs(lateral) <= bay.width / 2 - .88 && Math.abs(longitudinal) <= bay.length / 2 - 1.85) return bay;
    }
  }
}

/** Lookup uses only two bay records, not the visual workshop geometry. */
export function repairBayAt(progress: number, x: number): RepairBay | undefined {
  for (const id of serviceAreaIds(progress - 5, progress + 5)) for (const bay of repairBays(id)) {
    const dx = x - bay.x, dz = bay.progress - progress;
    const lateral = Math.cos(bay.yaw) * dx - Math.sin(bay.yaw) * dz;
    const longitudinal = Math.sin(bay.yaw) * dx + Math.cos(bay.yaw) * dz;
    if (Math.abs(lateral) <= bay.width / 2 - .88 && Math.abs(longitudinal) <= bay.length / 2 - 1.85) return bay;
  }
}
