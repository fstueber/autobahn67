import {networkBuildings,travelRegion} from '../core/travel-network.ts';
import { urbanRailBoxes } from '../core/urban-rail.ts';
import { stationRailBoxes } from '../core/station-rail.ts';
import { citiesNear, cityBounds, cityBoxes, cityFlyoverMesh, cityParkingSurfaces, cityParkingRails } from '../core/city.ts';
import { cityStationBoxes, cityStationGarageSurfaces, cityStationGarageRails } from '../core/city-station.ts';
import { ruralRoutes, ruralBoxes } from '../core/rural-road.ts';
import RAPIER from '@dimforge/rapier3d-compat';
import { serviceArea, serviceAreaIds } from '../core/service-area.ts';

/** Fixed station obstacles use exactly the same dimensions and pose as their
 * visible models. At most one paired station area is active within the 100 m buffer. */
export class ServiceColliders {
  private readonly world: RAPIER.World;
  private readonly colliders: RAPIER.Collider[] = [];
  private readonly handles = new Set<number>();
  private id: string | undefined;
  private origin = 0;
  private touching = false;
  constructor(world: RAPIER.World) { this.world = world; }
  get count(): number { return this.colliders.length; }
  contains(collider: RAPIER.Collider): boolean { return this.handles.has(collider.handle); }
  clearContact(): void { this.touching = false; }
  sync(progress: number, origin: number, x?:number): void {
    const stations = serviceAreaIds(progress - 100, progress + 100);
    // Stream village buildings and islands in 160 m cells, with generous margins.
    const cell = Math.floor(progress/160);
    const rural = ruralRoutes(cell*160-100,(cell+1)*160+100);
    const cities=citiesNear(cell*160-100,(cell+1)*160+100).filter(c=>{
      const b=cityBounds(c);
      return c.progress+130>=cell*160-100&&c.progress-130<=(cell+1)*160+100 || x!==undefined&&x>=b.left-150&&x<=b.right+150;
    });
    const terminals=x!==undefined&&Math.abs(x)>1100?[travelRegion(progress)-1,travelRegion(progress),travelRegion(progress)+1].flatMap(networkBuildings).filter(b=>b.solid&&Math.abs(x-b.x)<220&&b.progress+b.length/2>=cell*160-100&&b.progress-b.length/2<=(cell+1)*160+100):[];
    const id = `${stations.join(",")}:${rural.length||cities.length||terminals.length ? cell : "none"}:${cities.map(c=>c.id+":"+c.side).join(",")}:${terminals.map(b=>b.id).join(",")}`;
    if (id !== this.id) {
      for (const c of this.colliders) this.world.removeCollider(c, true);
      this.colliders.length = 0; this.handles.clear(); this.touching = false; this.id = id;
      for(const district of cities)for(const part of ['deck','north','south'] as const){
        const mesh=cityFlyoverMesh(district,origin,part);
        const collider=this.world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.vertices,mesh.indices).setFriction(.4).setRestitution(0));
        this.colliders.push(collider);if(part!=='deck')this.handles.add(collider.handle);
      }
      for(const district of cities)for(const [barrier,meshes] of [[false,cityParkingSurfaces(district,origin)],[true,cityParkingRails(district,origin)],[false,cityStationGarageSurfaces(district,origin)],[true,cityStationGarageRails(district,origin)]] as const)for(const mesh of meshes){
        const collider=this.world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.vertices,mesh.indices).setFriction(.4).setRestitution(0));
        this.colliders.push(collider);if(barrier)this.handles.add(collider.handle);
      }
      for (const b of [...terminals,...stations.flatMap(station=>serviceArea(station).boxes), ...rural.flatMap(r=>ruralBoxes(r).filter(b=>b.progress>=cell*160-100 && b.progress<=(cell+1)*160+100)), ...cities.flatMap(cityBoxes).filter(b=>b.progress>=cell*160-140&&b.progress<=(cell+1)*160+140), ...cities.flatMap(c=>[...urbanRailBoxes(c,'tram'),...urbanRailBoxes(c,'metro')]), ...cities.flatMap(cityStationBoxes), ...cities.filter(c=>c.side===-1).flatMap(c=>stationRailBoxes(c.id))]) {
        if (!b.solid) continue;
        const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.width / 2, b.height / 2, b.length / 2)
          .setTranslation(b.x, b.y, origin - b.progress)
          .setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) })
          .setFriction(.35).setRestitution(0));
        this.colliders.push(c); this.handles.add(c.handle);
      }
    } else if (origin !== this.origin) {
      for (const c of this.colliders) {
        const p = c.translation(); c.setTranslation({ x: p.x, y: p.y, z: p.z + origin - this.origin });
      }
    }
    this.origin = origin;
  }
  /** Contact entry triggers the existing sound, damage and cruise-cancel path. */
  contact(chassis: RAPIER.Collider,rear?:RAPIER.Collider): { touching: boolean; entered: boolean } {
    let touching = false;
    for(const body of rear?[chassis,rear]:[chassis])this.world.contactPairsWith(body, other => {
      if (!this.contains(other)) return;
      this.world.contactPair(body, other, manifold => {
        if (manifold.numSolverContacts() > 0) touching = true;
      });
    });
    const entered = touching && !this.touching; this.touching = touching;
    return { touching, entered };
  }
}
