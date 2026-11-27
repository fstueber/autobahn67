import { OPPOSITE_CENTER, ROAD_HALF, roadCenter, roadSlope } from './driving.ts';

/** Shared road sampling grid, including the 160 m visual chunk boundaries. */
export const ROAD_SAMPLE = 4;
/** Road-relative offsets of the median and the two outer guardrails. */
export const GUARDRAIL_OFFSETS = [ -ROAD_HALF - 2, ROAD_HALF + 3.5, OPPOSITE_CENTER - ROAD_HALF - 3.5 ] as const;
export const GUARDRAIL_TOP = .79;
export const GUARDRAIL_BOTTOM = .51;
/** Solid collision envelope includes the posts and beam. */
export const GUARDRAIL_HEIGHT = .85;
export const GUARDRAIL_HALF_WIDTH = .08;
export const GUARDRAIL_OVERLAP = .12;
export const GUARDRAIL_RADIUS = 80;
export const GUARDRAIL_MAX_COLLIDERS = (2 * Math.ceil(GUARDRAIL_RADIUS / ROAD_SAMPLE) + 1) * GUARDRAIL_OFFSETS.length;

/** Same lateral projection as the rendered road strip. */
export function roadX(progress: number, offset: number): number {
  return roadCenter(progress) + offset * Math.hypot(1, roadSlope(progress));
}

/** Inclusive segment indices; negative progress works when reversing. */
export function guardrailWindow(progress: number): { first: number; last: number } {
  const center = Math.floor(progress / ROAD_SAMPLE);
  const radius = Math.ceil(GUARDRAIL_RADIUS / ROAD_SAMPLE);
  return { first: center - radius, last: center + radius };
}

/** A solid cuboid follows the exact chord between two rendered rail samples.
 * Slightly extend each end to close seams on bends and chunk boundaries.
 * Local forward is -Z, while progress increases along the road.
 */
export function guardrailSegment(index: number, offset: number, origin: number) {
  const start = index * ROAD_SAMPLE, end = start + ROAD_SAMPLE;
  const x0 = roadX(start, offset), x1 = roadX(end, offset);
  return {
    x: (x0 + x1) / 2, y: GUARDRAIL_HEIGHT / 2, z: origin - (start + end) / 2,
    yaw: -Math.atan2(x1 - x0, ROAD_SAMPLE),
    halfWidth: GUARDRAIL_HALF_WIDTH, halfHeight: GUARDRAIL_HEIGHT / 2,
    halfLength: Math.hypot(x1 - x0, ROAD_SAMPLE) / 2 + GUARDRAIL_OVERLAP
  };
}
