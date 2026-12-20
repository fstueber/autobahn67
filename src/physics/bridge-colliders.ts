import RAPIER from '@dimforge/rapier3d-compat';
import { bridgeMesh, bridgeSupports, interchanges } from '../core/interchange.ts';

/** Deck surfaces remain eligible for suspension rays; parapets do not. */
export class BridgeColliders {
  private id: number|undefined;
  private origin=0;
  private colliders:RAPIER.Collider[]=[];
  private barriers=new Set<number>();
  private touching=false;
  private readonly world: RAPIER.World;

  constructor(world: RAPIER.World) {
    this.world = world;
  }
  get count():number{return this.colliders.length;}
  containsBarrier(c:RAPIER.Collider):boolean{return this.barriers.has(c.handle);}
  clearContact():void{this.touching=false;}
  sync(progress:number,origin:number):void {
    const j=interchanges(progress-100,progress+100).find(j=>Math.abs(j.progress-progress)<=100);
    if(j?.id!==this.id){
      for(const c of this.colliders)this.world.removeCollider(c,true);
      this.colliders=[];this.barriers.clear();this.touching=false;this.id=j?.id;
      if(j)for(const part of ['deck','north','south'] as const){
        const mesh=bridgeMesh(j,j.progress,part);
        const c=this.world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.vertices,mesh.indices)
          .setTranslation(0,0,origin-j.progress).setFriction(.4).setRestitution(0));
        this.colliders.push(c);if(part!=='deck')this.barriers.add(c.handle);
      }
      if(j)for(const b of bridgeSupports(j)){
        const c=this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.width/2,b.height/2,b.length/2)
          .setTranslation(b.x,b.y,origin-j.progress).setFriction(.35).setRestitution(0));
        this.colliders.push(c);this.barriers.add(c.handle);
      }
    }else if(origin!==this.origin){
      for(const c of this.colliders){const t=c.translation();c.setTranslation({x:t.x,y:t.y,z:t.z+origin-this.origin});}
    }
    this.origin=origin;
  }
  contact(chassis:RAPIER.Collider,rear?:RAPIER.Collider):{touching:boolean;entered:boolean}{
    let touching=false;
    for(const body of rear?[chassis,rear]:[chassis])this.world.contactPairsWith(body,other=>{
      if(!this.containsBarrier(other))return;
      this.world.contactPair(body,other,manifold=>{if(manifold.numSolverContacts()>0)touching=true;});
    });
    const entered=touching&&!this.touching;this.touching=touching;return {touching,entered};
  }
}
