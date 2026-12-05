import { roadX } from './guardrails.ts';
import { TUNNEL_CLEARANCE, TUNNEL_LEFT, TUNNEL_MEDIAN, TUNNEL_RIGHT, TUNNEL_ROOF, TUNNEL_SAMPLE, TUNNEL_WALL, tunnelsNear } from './tunnel.ts';

/** Closed swept volumes used verbatim for the renderer and Rapier colliders. */
export interface TunnelMesh { vertices: Float32Array; indices: Uint32Array }
export function tunnelMesh(from: number, to: number, origin: number): TunnelMesh {
  const vertices: number[] = [], indices: number[] = [];
  const prism = (a: number, b: number, left: number, right: number, bottom: number, top: number) => {
    const base = vertices.length / 3;
    const steps = Math.ceil((b - a) / TUNNEL_SAMPLE);
    for (let i = 0; i <= steps; i++) {
      const p = a + (b - a) * i / steps;
      vertices.push(roadX(p,left),bottom,origin-p,roadX(p,right),bottom,origin-p,
        roadX(p,right),top,origin-p,roadX(p,left),top,origin-p);
      if (i > 0) for (let j = 0; j < 4; j++) {
        const u = base + (i-1)*4+j, v = base + (i-1)*4+(j+1)%4;
        indices.push(u,u+4,v,v,u+4,v+4);
      }
    }
    const end = base + steps*4;
    indices.push(base,base+1,base+2,base,base+2,base+3,end,end+2,end+1,end,end+3,end+2);
  };
  for (const t of tunnelsNear(from,to)) {
    const a = Math.max(from,t.start), b = Math.min(to,t.end);
    prism(a,b,TUNNEL_LEFT-TUNNEL_WALL,TUNNEL_LEFT,0,TUNNEL_CLEARANCE);
    prism(a,b,TUNNEL_MEDIAN-TUNNEL_WALL/2,TUNNEL_MEDIAN+TUNNEL_WALL/2,0,TUNNEL_CLEARANCE);
    prism(a,b,TUNNEL_RIGHT,TUNNEL_RIGHT+TUNNEL_WALL,0,TUNNEL_CLEARANCE);
    prism(a,b,TUNNEL_LEFT-TUNNEL_WALL,TUNNEL_RIGHT+TUNNEL_WALL,TUNNEL_CLEARANCE,TUNNEL_ROOF);
  }
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}
