import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH } from '../core/scenery.ts';
import { tunnelChunkIndices } from '../core/tunnel.ts';
import { tunnelMesh } from '../core/tunnel-geometry.ts';

/** At most three nearby 160 m sections. The flat motorway remains the floor. */
export class TunnelColliders {
  private readonly world: RAPIER.World;
  private readonly chunks = new Map<number,RAPIER.Collider>();
  private readonly handles = new Set<number>();
  private origin = 0;
  private touching = false;
  constructor(world: RAPIER.World) { this.world = world; }
  get count(): number { return this.chunks.size; }
  contains(collider: RAPIER.Collider): boolean { return this.handles.has(collider.handle); }
  clearContact(): void { this.touching = false; }
  sync(progress: number, origin: number): void {
    const wanted = tunnelChunkIndices(progress);
    for (const [index,c] of this.chunks) {
      if (!wanted.includes(index)) {
        this.handles.delete(c.handle); this.world.removeCollider(c,true); this.chunks.delete(index);
      } else if (origin !== this.origin) {
        c.setTranslation({x:0,y:0,z:origin-index*CHUNK_LENGTH});
      }
    }
    for (const index of wanted) if (!this.chunks.has(index)) {
      const start = index*CHUNK_LENGTH, mesh = tunnelMesh(start,start+CHUNK_LENGTH,start);
      const c = this.world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.vertices,mesh.indices)
        .setTranslation(0,0,origin-start).setFriction(.35).setRestitution(0));
      this.chunks.set(index,c); this.handles.add(c.handle);
    }
    this.origin = origin;
  }
  contact(chassis: RAPIER.Collider,rear?:RAPIER.Collider): {touching:boolean;entered:boolean} {
    let touching = false;
    for(const body of rear?[chassis,rear]:[chassis])this.world.contactPairsWith(body,other=>{
      if (this.contains(other)) this.world.contactPair(body,other,manifold=>{if(manifold.numSolverContacts()>0)touching=true;});
    });
    const entered = touching && !this.touching; this.touching=touching;
    return {touching,entered};
  }
}
