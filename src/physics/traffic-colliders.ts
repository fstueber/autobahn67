import RAPIER from '@dimforge/rapier3d-compat';
import { trafficPose, VEHICLE_LENGTH, VEHICLE_WIDTH } from '../traffic/traffic.ts';
import type { TrafficVehicle } from '../traffic/traffic.ts';

interface Proxy { body: RAPIER.RigidBody; collider: RAPIER.Collider }
/** Kinematic proxies for the nearby AI fleet. The player has full rigid-body
 * contacts, while the IDM simulation remains authoritative for AI motion.
 * Proxy lifetimes follow traffic IDs; floating-origin shifts are teleports,
 * not kinematic movement (which would generate enormous contact impulses).
 */
export class TrafficColliders {
  private readonly proxies = new Map<string, Proxy>();
  private touching = new Set<string>();
  private origin = 0;
  private readonly world: RAPIER.World;
  constructor(world: RAPIER.World) { this.world = world; }
  get count(): number { return this.proxies.size; }
  sync(vehicles: readonly TrafficVehicle[], origin: number, playerProgress: number): void {
    // 120 m is greater than the maximum one-step closing distance by two orders of magnitude.
    // Limit physics work independently of the longer rendering distance.
    const nearby = vehicles.filter(v => Math.abs(v.progress - playerProgress) <= 120);
    const wanted = new Set(nearby.map(v => v.id));
    for (const [id, proxy] of this.proxies) if (!wanted.has(id)) {
      this.world.removeRigidBody(proxy.body); this.proxies.delete(id); this.touching.delete(id);
    }
    for (const v of nearby) {
      const pose = trafficPose(v, origin);
      const height = v.kind === 'bus' ? 1.35 : v.kind === 'truck' || v.kind === 'tractor' ? 1.4 : .56;
      const pitch=v.posePitch??0, lift=v.kind==='bus'?1.83:height+.17;
      const sy=Math.sin(pose.yaw/2),cy=Math.cos(pose.yaw/2),sp=Math.sin(pitch/2),cp=Math.cos(pitch/2);
      // Same yaw * local pitch orientation as the rendered car. Rotate the
      // vertical collider offset so the chassis follows the sloped ramp.
      const position = { x: pose.x + lift*Math.sin(pitch)*Math.sin(pose.yaw), y: pose.y + lift*Math.cos(pitch), z: pose.z + lift*Math.sin(pitch)*Math.cos(pose.yaw) };
      const rotation = { x: cy*sp, y: sy*cp, z: -sy*sp, w: cy*cp };
      let proxy = this.proxies.get(v.id);
      if (!proxy) {
        const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(position.x, position.y, position.z).setRotation(rotation));
        const collider = this.world.createCollider(RAPIER.ColliderDesc.cuboid(VEHICLE_WIDTH[v.kind] / 2, height, VEHICLE_LENGTH[v.kind] / 2).setRestitution(0).setFriction(.25), body);
        proxy = { body, collider }; this.proxies.set(v.id, proxy);
      } else if (origin !== this.origin) {
        const p = proxy.body.translation();
        proxy.body.setTranslation({ x: p.x, y: p.y, z: p.z + origin - this.origin }, true);
      }
      proxy.body.setNextKinematicTranslation(position);
      proxy.body.setNextKinematicRotation(rotation);
    }
    this.origin = origin;
  }
  /** A persistent contact only emits a new impact on entry, not at 60 Hz. */
  contacts(chassis: RAPIER.Collider,rear?:RAPIER.Collider): string[] {
    const next = new Set<string>();
    for (const [id, proxy] of this.proxies) {
      for(const body of rear?[chassis,rear]:[chassis])this.world.contactPair(body, proxy.collider, manifold => {
        if (manifold.numSolverContacts() > 0) next.add(id);
      });
    }
    const entered = [...next].filter(id => !this.touching.has(id));
    this.touching = next;
    return entered;
  }
}
