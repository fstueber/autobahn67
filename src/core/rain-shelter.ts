import { kioskRoof } from './kiosk.ts';
import { serviceAreaIds, serviceAreaRoofs } from './service-area.ts';

/** Roof volumes in global coordinates, independent of the floating origin. */
export interface RainShelter {
  x: number; progress: number; cos: number; sin: number;
  halfWidth: number; halfLength: number; top: number;
}
export interface RainPoint { x: number; y: number; progress: number }

/** The camera-relative rain volume extends less than 40 m in any direction. */
export function rainSheltersNear(progress: number): RainShelter[] {
  return serviceAreaIds(progress - 60, progress + 60).flatMap(id => [...serviceAreaRoofs(id), kioskRoof(id)].map(roof => ({
    x: roof.x, progress: roof.progress, cos: Math.cos(roof.yaw), sin: Math.sin(roof.yaw),
    halfWidth: roof.width / 2, halfLength: roof.length / 2, top: roof.y + roof.height / 2,
  })));
}

/** Does any part of a streak intersect the vertical volume below a roof?
 * Clip the segment against the two rotated horizontal slabs, then test height.
 * A streak crossing the edge is omitted entirely (sub-metre approximation). */
export function roofBlocksStreak(roof: RainShelter, a: RainPoint, b: RainPoint): boolean {
  const ax = a.x - roof.x, az = roof.progress - a.progress;
  const bx = b.x - roof.x, bz = roof.progress - b.progress;
  const u = roof.cos * ax - roof.sin * az;
  const v = roof.sin * ax + roof.cos * az;
  const du = roof.cos * (bx - ax) - roof.sin * (bz - az);
  const dv = roof.sin * (bx - ax) + roof.cos * (bz - az);
  let enter = 0, exit = 1;
  if (Math.abs(du) < 1e-9) {
    if (Math.abs(u) > roof.halfWidth) return false;
  } else {
    const t1 = (-roof.halfWidth - u) / du, t2 = (roof.halfWidth - u) / du;
    enter = Math.max(enter, Math.min(t1, t2)); exit = Math.min(exit, Math.max(t1, t2));
  }
  if (Math.abs(dv) < 1e-9) {
    if (Math.abs(v) > roof.halfLength) return false;
  } else {
    const t1 = (-roof.halfLength - v) / dv, t2 = (roof.halfLength - v) / dv;
    enter = Math.max(enter, Math.min(t1, t2)); exit = Math.min(exit, Math.max(t1, t2));
  }
  if (enter > exit) return false;
  const dy = b.y - a.y;
  return Math.min(a.y + enter * dy, a.y + exit * dy) <= roof.top;
}

export function rainSheltered(roofs: readonly RainShelter[], point: RainPoint): boolean {
  return roofs.some(roof => roofBlocksStreak(roof, point, point));
}
