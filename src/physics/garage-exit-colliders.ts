import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH } from '../core/scenery.ts';
import { garageExitMesh, garageExitNear, type ExitPart } from '../core/garage-exit.ts';

/** Stream the same shell triangles used by the renderer. Only the floor is a
 * suspension surface; walls and ceiling remain solid collision barriers. */
export class GarageExitColliders {
  private readonly world:RAPIER.World;
  private chunks=new Map<number,RAPIER.Collider[]>();
  private barriers=new Set<number>();
  private origin=0;
  private touching=false;
  constructor(world:RAPIER.World){this.world=world;}
  containsBarrier(c:RAPIER.Collider):boolean{return this.barriers.has(c.handle);}
  clearContact():void{this.touching=false;}
  sync(progress:number,origin:number):void{
    const first=Math.floor((progress-80)/CHUNK_LENGTH),last=Math.floor((progress+80)/CHUNK_LENGTH);
    for(const [index,colliders] of this.chunks){
      if(index<first||index>last){for(const c of colliders){this.barriers.delete(c.handle);this.world.removeCollider(c,true);}this.chunks.delete(index);}
      else if(origin!==this.origin)for(const c of colliders)c.setTranslation({x:0,y:0,z:origin-index*CHUNK_LENGTH});
    }
    for(let i=first;i<=last;i++){
      const start=i*CHUNK_LENGTH,end=start+CHUNK_LENGTH;
      if(this.chunks.has(i)||!garageExitNear(start,end))continue;
      const colliders:RAPIER.Collider[]=[];
      for(const part of ['floor','walls','roof'] as ExitPart[]){
        const m=garageExitMesh(start,end,start,part);if(!m.indices.length)continue;
        const c=this.world.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices,m.indices).setTranslation(0,0,origin-start).setFriction(.4).setRestitution(0));
        colliders.push(c);if(part!=='floor')this.barriers.add(c.handle);
      }
      this.chunks.set(i,colliders);
    }
    this.origin=origin;
  }
  contact(chassis:RAPIER.Collider,rear?:RAPIER.Collider):{touching:boolean;entered:boolean}{
    let touching=false;
    for(const body of rear?[chassis,rear]:[chassis])this.world.contactPairsWith(body,other=>{if(this.containsBarrier(other))this.world.contactPair(body,other,m=>{if(m.numSolverContacts()>0)touching=true;});});
    const entered=touching&&!this.touching;this.touching=touching;return {touching,entered};
  }
}
