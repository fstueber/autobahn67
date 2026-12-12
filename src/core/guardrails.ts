import { garageExitOpening } from './garage-exit.ts';
import { westOpening, eastOpening } from './interchange.ts';
import { ruralOpening } from './rural-road.ts';
import { outerRailOffset, separatedAt, serviceSection, oppositeOuterRailOffset, oppositeSeparatedAt, oppositeServiceSection } from './road-network.ts';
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
/** Three base barriers plus two parallel barriers per separated service road. */
export const GUARDRAIL_MAX_COLLIDERS = (2 * Math.ceil(GUARDRAIL_RADIUS / ROAD_SAMPLE) + 1) * 7;
export interface RailSpan { left: number; right: number }
/** Endpoint offsets for each rail chord. Rendering and physics consume this
 * same list, so no invisible barrier can remain across a junction opening. */
export function guardrailSpans(index: number): RailSpan[] {
  const start = index * ROAD_SAMPLE, end = start + ROAD_SAMPLE;
  const [median, main, opposite] = GUARDRAIL_OFFSETS;
  const spans = [ { left: median, right: median }, { left: outerRailOffset(start), right: outerRailOffset(end) }, { left: oppositeOuterRailOffset(start), right: oppositeOuterRailOffset(end) } ];
  if (westOpening(start) || westOpening(end)) spans.splice(2, 1);
  if (garageExitOpening(start) || garageExitOpening(end) || ruralOpening(start) || ruralOpening(end) || eastOpening(start) || eastOpening(end)) spans.splice(1, 1);
  if (separatedAt(start) && separatedAt(end)) {
    spans.push({ left: main, right: main }, { left: serviceSection(start)!.left - .5, right: serviceSection(end)!.left - .5 });
  }
  if (oppositeSeparatedAt(start) && oppositeSeparatedAt(end)) spans.push({left:opposite,right:opposite},{left:oppositeServiceSection(start)!.right+.5,right:oppositeServiceSection(end)!.right+.5});
  return spans;
}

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
export function guardrailSegment(index: number, offset: number, origin: number, endOffset = offset) {
  const start = index * ROAD_SAMPLE, end = start + ROAD_SAMPLE;
  const x0 = roadX(start, offset), x1 = roadX(end, endOffset);
  return {
    x: (x0 + x1) / 2, y: GUARDRAIL_HEIGHT / 2, z: origin - (start + end) / 2,
    yaw: -Math.atan2(x1 - x0, ROAD_SAMPLE),
    halfWidth: GUARDRAIL_HALF_WIDTH, halfHeight: GUARDRAIL_HEIGHT / 2,
    halfLength: Math.hypot(x1 - x0, ROAD_SAMPLE) / 2 + GUARDRAIL_OVERLAP
  };
}
