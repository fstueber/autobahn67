import { stationGarageHoles } from '../core/city-station.ts';
import { CITY_GROUND_HALF } from '../core/city.ts';
import { garageExitHoles } from '../core/garage-exit.ts';
import { groundSurfaceMesh } from '../core/terrain-holes.ts';
import RAPIER from '@dimforge/rapier3d-compat';
import { garageBoxes, garageHole, garageRampMesh, garageRamps, garagesNear } from '../core/garage.ts';

/** A bounded excavation in the ground slab, and the five actual underground decks. */
export class GarageColliders {
  private readonly world: RAPIER.World;
  private ground: RAPIER.Collider[] = [];
  private solids: RAPIER.Collider[] = [];
  private barriers = new Set<number>();
  private id: string|undefined;
  private origin = NaN;
  private groundKey = "";
  private holeCell = NaN;
  private holes: ReturnType<typeof garageExitHoles> = [];
  private touching = false;
  constructor(world:RAPIER.World) { this.world=world; }
  get count():number {return this.solids.length;}
  containsBarrier(c:RAPIER.Collider):boolean {return this.barriers.has(c.handle);}
  clearContact():void {this.touching=false;}
  sync(progress:number,origin:number):void {
    const g=garagesNear(progress-55,progress+55)[0];
    const cell=Math.floor(progress/160), from=cell*160-160,to=(cell+2)*160;
    if(cell!==this.holeCell){this.holes=[...garagesNear(from,to).map(garageHole),...garageExitHoles(from,to),...stationGarageHoles(from,to)];this.holeCell=cell;}
    const holes=this.holes;
    const key=holes.length?`${cell}:${origin}`:"solid";
    if(g?.id===this.id&&this.ground.length&&key===this.groundKey&&(!g||origin===this.origin))return;
    if(g?.id!==this.id||!this.ground.length) {
      for(const c of this.solids)this.world.removeCollider(c,true);
      this.solids=[];this.barriers.clear();this.touching=false;
      if(g){
        for(const b of garageBoxes(g)){
          if(b.kind!=='floor'&&b.kind!=='wall'&&b.kind!=='column')continue;
          const c=this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.width/2,b.height/2,b.length/2).setTranslation(b.x,b.y,origin-b.progress).setFriction(.4).setRestitution(0));
          this.solids.push(c);if(b.kind!=='floor')this.barriers.add(c.handle);
        }
        for(const ramp of garageRamps())for(const part of ['surface','rail'] as const){
          if(part==='rail'&&ramp.level===0)continue; // entrance retaining walls already cover it
          const m=garageRampMesh(g,ramp,g.progress,part);
          const c=this.world.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices,m.indices).setTranslation(0,0,origin-g.progress).setFriction(.4).setRestitution(0));
          this.solids.push(c);if(part==='rail')this.barriers.add(c.handle);
        }
      }
    }else if(g){
      for(const c of this.solids){const t=c.translation();c.setTranslation({x:t.x,y:t.y,z:t.z+origin-this.origin});}
    }
    if(key!==this.groundKey||!this.ground.length){
    for(const c of this.ground)this.world.removeCollider(c,true);
    this.ground=[];
    const slab=(x0:number,x1:number,z0:number,z1:number)=>{
      if(x1<=x0||z1<=z0)return;
      this.ground.push(this.world.createCollider(RAPIER.ColliderDesc.cuboid((x1-x0)/2,.5,(z1-z0)/2).setTranslation((x0+x1)/2,-.5,(z0+z1)/2)));
    };
    if(holes.length){
      // Do not use cuboids to partition a cutting: their vertical
      // interior faces can obstruct the vehicle while it climbs to the portal.
      // A single horizontal mesh matches the visible openings; only the
      // deliberately modelled tunnel walls are vertical collision barriers.
      const m=groundSurfaceMesh(from,to,-CITY_GROUND_HALF,CITY_GROUND_HALF,holes,origin);
      if(m.indices.length)this.ground.push(this.world.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices,m.indices).setFriction(.4)));
    }else slab(-CITY_GROUND_HALF,CITY_GROUND_HALF,-100000,100000);
    this.groundKey=key;
    }
    this.id=g?.id;this.origin=origin;
  }
  contact(chassis:RAPIER.Collider,rear?:RAPIER.Collider):{touching:boolean;entered:boolean}{
    let touching=false;
    for(const body of rear?[chassis,rear]:[chassis])this.world.contactPairsWith(body,other=>{
      if(!this.containsBarrier(other))return;
      this.world.contactPair(body,other,m=>{if(m.numSolverContacts()>0)touching=true;});
    });
    const entered=touching&&!this.touching;this.touching=touching;return {touching,entered};
  }
}
