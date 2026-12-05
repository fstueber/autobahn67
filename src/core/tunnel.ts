import { OPPOSITE_CENTER, ROAD_HALF, roadOffset } from './driving.ts';
import { CHUNK_LENGTH } from './scenery.ts';

/** A cut-and-cover tunnel on the existing motorway alignment. All distances
 * are global progress coordinates, including when driving in reverse. */
export const TUNNEL_FIRST = 2880;
export const TUNNEL_INTERVAL = 9600;
export const TUNNEL_LENGTH = 480;
export const TUNNEL_LIMIT = 100;
export const TUNNEL_CLEARANCE = 5.8;
export const TUNNEL_ROOF = 6.4;
export const TUNNEL_LEFT = OPPOSITE_CENTER - ROAD_HALF - 4.5;
export const TUNNEL_RIGHT = ROAD_HALF + 4.5;
export const TUNNEL_MEDIAN = -ROAD_HALF - 2.25;
export const TUNNEL_WALL = .45;
export const TUNNEL_SAMPLE = 4;
export const TUNNEL_LAMP_SPACING = 16;
export const TUNNEL_DRY_TRANSITION = 24;

export interface MotorwayTunnel { id: number; start: number; end: number }
export function motorwayTunnel(id: number): MotorwayTunnel {
  const start = TUNNEL_FIRST + id * TUNNEL_INTERVAL;
  return { id, start, end: start + TUNNEL_LENGTH };
}
export function tunnelsNear(from: number, to: number): MotorwayTunnel[] {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return [];
  const result: MotorwayTunnel[] = [];
  for (let id = Math.floor((from - TUNNEL_FIRST) / TUNNEL_INTERVAL); id <= Math.floor((to - TUNNEL_FIRST) / TUNNEL_INTERVAL); id++) {
    const tunnel = motorwayTunnel(id);
    if (tunnel.start < to && tunnel.end > from) result.push(tunnel);
  }
  return result;
}
export function tunnelAt(progress: number): MotorwayTunnel | undefined {
  if (!Number.isFinite(progress)) return;
  const t = motorwayTunnel(Math.floor((progress - TUNNEL_FIRST) / TUNNEL_INTERVAL));
  return progress < t.end ? t : undefined;
}
/** The two bores share a roof but are divided by a solid central wall. */
export function tunnelBore(progress: number, offset: number, height = .65): 1 | -1 | undefined {
  if (!tunnelAt(progress) || !Number.isFinite(offset) || !Number.isFinite(height) || height < 0 || height >= TUNNEL_CLEARANCE) return;
  if (offset > TUNNEL_MEDIAN + TUNNEL_WALL / 2 && offset < TUNNEL_RIGHT) return 1;
  if (offset < TUNNEL_MEDIAN - TUNNEL_WALL / 2 && offset > TUNNEL_LEFT) return -1;
}
/** Wet tires carry water into the portals. The interior itself is dry. */
export function tunnelWetnessFactor(progress: number, offset: number, height = .65): number {
  const t = tunnelAt(progress);
  if (!t || !tunnelBore(progress, offset, height)) return 1;
  return Math.max(0, 1 - Math.min(progress - t.start, t.end - progress) / TUNNEL_DRY_TRANSITION);
}
export function tunnelAtWorld(progress: number, x: number, height = .65): 1 | -1 | undefined {
  return tunnelBore(progress, roadOffset(x, progress), height);
}
/** Direction-aware limit lookup also works on the opposing carriageway. */
export function tunnelLimit(progress: number): 100 | null { return tunnelAt(progress) ? TUNNEL_LIMIT : null; }
export function tunnelChunkIndices(progress: number, radius = 80): number[] {
  if (!Number.isFinite(progress)) return [];
  const first = Math.floor((progress - radius) / CHUNK_LENGTH), last = Math.floor((progress + radius) / CHUNK_LENGTH);
  const indices: number[] = [];
  for (let i = first; i <= last; i++) if (tunnelsNear(i * CHUNK_LENGTH, (i + 1) * CHUNK_LENGTH).length) indices.push(i);
  return indices;
}
