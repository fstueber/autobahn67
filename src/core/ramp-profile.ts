import { LANE_WIDTH, ROAD_HALF } from './driving.ts';

/** Shared longitudinal profile: 60 m taper plus 240 m parallel auxiliary lane,
 * then a single-lane curved connector to the at-grade junction. */
export const AUX_LENGTH = 300;
export const AUX_TAPER = 60;
export const RAMP_HALF = LANE_WIDTH / 2;
export const AUX_CENTER = ROAD_HALF + RAMP_HALF;
export const EAST_JUNCTION = 104;
export const EAST_COUNTRY = 192;
export const WEST_JUNCTION = -112;
export const RAMP_LENGTH = 480;
export const clamp01 = (v:number) => Math.max(0,Math.min(1,v));
export function rampSmooth(v:number):number { const t=clamp01(v); return t*t*t*(10+t*(-15+6*t)); }
/** Distance measured from the motorway end, irrespective of travel direction. */
export function rampCenter(distance:number, junction:number, carriageway=0, side=1):number {
  const parallel=carriageway+side*(ROAD_HALF+RAMP_HALF*rampSmooth(distance/AUX_TAPER));
  return parallel+(junction-parallel)*rampSmooth((distance-AUX_LENGTH)/(RAMP_LENGTH-AUX_LENGTH));
}
export function rampHalf(distance:number):number {
  return RAMP_HALF*(.4+.6*rampSmooth(distance/AUX_TAPER)) + 4.75*rampSmooth((distance-(RAMP_LENGTH-24))/24);
}
export function rampTouchesMotorway(distance:number,junction=EAST_JUNCTION,carriageway=0,side=1):boolean {
  return distance>=0&&distance<=RAMP_LENGTH&&side*(rampCenter(distance,junction,carriageway,side)-carriageway)-rampHalf(distance)<=ROAD_HALF+3.75;
}
