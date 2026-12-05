/** Visual-only layout. Distances use the same global road coordinate as the simulation. */
export const CHUNK_LENGTH = 160;
export const DELINEATOR_SPACING = 50;

/** Return global grid positions in a half-open chunk, including negative chunks. */
export function gridPositions(start: number, end: number, spacing: number): number[] {
  if (!Number.isFinite(spacing) || spacing <= 0 || !Number.isFinite(start) || !Number.isFinite(end)) throw new RangeError('Invalid grid');
  const result: number[] = [];
  for (let i = Math.ceil(start / spacing); i * spacing < end; i++) result.push(i * spacing);
  return result;
}

export type SignKind = 'direction' | 'motorway' | 'exit' | 'exit-now' | 'service' | 'merge' | 'rural-exit' | 'rural-now' | 'rural-return' | 'village' | 'village-end' | 'roundabout' | 'signal-ahead';
/** One decorative sign per 800 m; signs do not advertise unimplemented exits. */
export function roadsideSign(index: number): SignKind | undefined {
  const cycle = ((index % 5) + 5) % 5;
  if (cycle !== 0) return undefined;
  return ((index % 10) + 10) % 10 === 0 ? 'direction' : 'motorway';
}

/** Stable per-chunk random sequence, unaffected by load order or origin rebasing. */
export function seededRandom(seed: number): () => number {
  let n = seed >>> 0;
  return () => { n = (Math.imul(1664525, n) + 1013904223) >>> 0; return n / 4294967296; };
}

/** Keep the same eight-chunk budget when the camera faces the other carriageway. */
export function roadChunkWindow(progress:number,direction:1|-1=1):{first:number;last:number}{
  const current=Math.floor(progress/CHUNK_LENGTH);
  return direction===1?{first:current-2,last:current+5}:{first:current-5,last:current+2};
}
