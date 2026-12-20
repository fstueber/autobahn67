import RAPIER from '@dimforge/rapier3d-compat';
import { guardrailSpans, guardrailSegment, guardrailWindow } from '../core/guardrails.ts';

/** Fixed, solid barriers streamed independently of rendering. Only nearby
 * rail segments are allocated; their global IDs survive floating-origin shifts.
 */
export class GuardrailColliders {
  private readonly segments = new Map<number, RAPIER.Collider[]>();
  private readonly handles = new Set<number>();
  private readonly world: RAPIER.World;
  private origin = 0;
  private first = Infinity;
  private last = -Infinity;
  private touching = false;
  constructor(world: RAPIER.World) { this.world = world; }
  get count(): number { return this.handles.size; }
  contains(collider: RAPIER.Collider): boolean { return this.handles.has(collider.handle); }
  clearContact(): void { this.touching = false; }

  /** Synchronize before the physics step, not the render loop. Rebase existing
   * fixed colliders without creating fictitious kinematic velocity or impulses.
   */
  sync(progress: number, origin: number): void {
    const { first, last } = guardrailWindow(progress);
    if (first === this.first && last === this.last && origin === this.origin) return;
    for (const [index, colliders] of this.segments) {
      if (index < first || index > last) {
        for (const collider of colliders) {
          this.handles.delete(collider.handle);
          this.world.removeCollider(collider, true);
        }
        this.segments.delete(index);
      } else if (origin !== this.origin) {
        for (const collider of colliders) {
          const p = collider.translation();
          collider.setTranslation({ x: p.x, y: p.y, z: p.z + origin - this.origin });
        }
      }
    }
    for (let index = first; index <= last; index++) {
      if (this.segments.has(index)) continue;
      const colliders = guardrailSpans(index).map(span => {
        const p = guardrailSegment(index, span.left, origin, span.right);
        const collider = this.world.createCollider(RAPIER.ColliderDesc.cuboid(p.halfWidth, p.halfHeight, p.halfLength)
          .setTranslation(p.x, p.y, p.z)
          .setRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) })
          .setFriction(.25).setRestitution(0));
        this.handles.add(collider.handle);
        return collider;
      });
      this.segments.set(index, colliders);
    }
    this.first = first; this.last = last; this.origin = origin;
  }

  /** Report contact entry once for a continuous scrape across multiple segments. */
  contact(chassis: RAPIER.Collider,rear?:RAPIER.Collider): { touching: boolean; entered: boolean } {
    let touching = false;
    for(const body of rear?[chassis,rear]:[chassis])this.world.contactPairsWith(body, other => {
      if (!this.contains(other)) return;
      this.world.contactPair(body, other, manifold => {
        if (manifold.numSolverContacts() > 0) touching = true;
      });
    });
    const entered = touching && !this.touching;
    this.touching = touching;
    return { touching, entered };
  }
}
