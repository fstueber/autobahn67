import RAPIER from '@dimforge/rapier3d-compat';
import { automaticGear, brakeImpulse, driveForce, engineRpm, isOffroad, MAX_SPEED, normalizeControls, resistanceForce, roadCenter, roadOffset, roadSlope, SHIFT_CUT, SHIFT_INTERVAL, smoothSteering, STEP, steeringAngle, VEHICLE_MASS, WHEELBASE, WHEEL_RADIUS } from '../core/driving.ts';
import { TrafficColliders } from './traffic-colliders.ts';
import type { TrafficVehicle } from '../traffic/traffic.ts';
import type { Controls, Telemetry } from '../core/driving.ts';

/** Rapier chassis with four raycast wheels. Local forward is -Z; +X is the driver's right. */
export class Car {
  readonly world: RAPIER.World;
  readonly body: RAPIER.RigidBody;
  private readonly chassis: RAPIER.Collider;
  private readonly trafficColliders: TrafficColliders;
  contactIds: readonly string[] = [];
  collisionTime = 0;
  recoveryCount = 0;
  private readonly wheels: RAPIER.DynamicRayCastVehicleController;
  private gear = 1;
  private shiftRemaining = 0;
  private steer = 0;
  private distance = 0;
  private origin = 0;
  telemetry: Telemetry = { speed: 0, rpm: 850, gear: 1, distance: 0, steer: 0, offroad: false };
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    // All rendered road segments share the same flat ground in this milestone.
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(300, 0.5, 100000).setTranslation(0, -0.5, 0));
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.75, 0)
      .setCcdEnabled(true).setLinearDamping(0).setAngularDamping(0.7).setCanSleep(false));
    this.chassis = this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.88, 0.30, 1.85).setMass(VEHICLE_MASS).setRestitution(0), this.body);
    this.trafficColliders = new TrafficColliders(this.world);
    this.wheels = this.world.createVehicleController(this.body);
    this.wheels.indexUpAxis = 1;
    // In Rapier 0.18.2 this is an unusual setter name, not a method.
    this.wheels.setIndexForwardAxis = 2;
    // +Y contact normal crossed with +X axle gives -Z forward traction.
    for (const z of [-WHEELBASE / 2, WHEELBASE / 2]) for (const x of [-0.76, 0.76]) {
      this.wheels.addWheel({ x, y: -0.12, z }, { x: 0, y: -1, z: 0 }, { x: 1, y: 0, z: 0 }, 0.36, WHEEL_RADIUS);
      const i = this.wheels.numWheels() - 1;
      this.wheels.setWheelSuspensionStiffness(i, 42);
      this.wheels.setWheelSuspensionCompression(i, 4.5);
      this.wheels.setWheelSuspensionRelaxation(i, 5.5);
      this.wheels.setWheelMaxSuspensionTravel(i, 0.20);
      this.wheels.setWheelFrictionSlip(i, 3.2);
      this.wheels.setWheelMaxSuspensionForce(i, 11000);
    }
    this.reset(true);
    // Initialize collider positions/broad phase before the first suspension raycast.
    this.world.step();
  }
  /** Global longitudinal coordinate; the local physics origin is periodically rebased. */
  get progress(): number { return this.origin - this.body.translation().z; }
  get worldOrigin(): number { return this.origin; }
  get groundedWheels(): number {
    let count = 0;
    for (let i = 0; i < 4; i++) if (this.wheels.wheelIsInContact(i)) count++;
    return count;
  }
  reset(initial = false): void {
    if (!initial) this.recoveryCount++;
    this.contactIds = []; this.collisionTime = 0;
    this.trafficColliders.sync([], this.origin, this.progress);
    const s = initial ? 0 : this.progress;
    const slope = roadSlope(s);
    const heading = -Math.atan(slope);
    this.body.setTranslation({ x: roadCenter(s) + 3.75 * Math.hypot(1, slope), y: 0.75, z: this.origin - s }, true);
    this.body.setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.gear = 1; this.steer = 0; this.shiftRemaining = 0;
    for (let i = 0; i < 4; i++) {
      this.wheels.setWheelSteering(i, 0);
      this.wheels.setWheelEngineForce(i, 0);
      this.wheels.setWheelBrake(i, 0);
    }
    this.telemetry = { speed: 0, rpm: 850, gear: 1, distance: this.distance, steer: 0, offroad: false };
  }
  get trafficColliderCount(): number { return this.trafficColliders.count; }
  step(rawInput: Controls, vehicles: readonly TrafficVehicle[] = []): void {
    this.trafficColliders.sync(vehicles, this.origin, this.progress);
    this.collisionTime = Math.max(0, this.collisionTime - STEP);
    const input = normalizeControls(rawInput);
    const p = this.body.translation(), v = this.body.linvel();
    const speed = Math.hypot(v.x, v.z);
    const offroad = isOffroad(roadOffset(p.x, this.progress));
    this.steer = smoothSteering(this.steer, input.steer, STEP);
    this.shiftRemaining = Math.max(0, this.shiftRemaining - STEP);
    if (this.shiftRemaining === 0) {
      const nextGear = automaticGear(speed, this.gear, input.throttle);
      if (nextGear !== this.gear) { this.gear = nextGear; this.shiftRemaining = SHIFT_INTERVAL; }
    }
    const shifting = this.shiftRemaining > SHIFT_INTERVAL - SHIFT_CUT;
    const force = driveForce(speed, this.gear, shifting ? 0 : input.throttle) * (offroad ? 0.35 : 1);
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      // A negative rotation about +Y turns the -Z forward vector towards +X (right).
      this.wheels.setWheelSteering(i, front ? -steeringAngle(this.steer, speed) : 0);
      this.wheels.setWheelEngineForce(i, front ? 0 : force);
      this.wheels.setWheelBrake(i, brakeImpulse(input.brake, front));
      this.wheels.setWheelFrictionSlip(i, offroad ? 1.2 : 3.2);
    }
    // Explicit drag, rather than generic rigid-body damping; cap the impulse so it cannot reverse motion.
    if (speed > 0.0001) {
      const impulse = Math.min(VEHICLE_MASS * speed, resistanceForce(speed, offroad, input.throttle === 0) * STEP);
      this.body.applyImpulse({ x: -v.x / speed * impulse, y: 0, z: -v.z / speed * impulse }, true);
    }
    this.wheels.updateVehicle(STEP, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
    this.world.step();
    this.contactIds = this.trafficColliders.contacts(this.chassis);
    if (this.contactIds.length) {
      this.collisionTime = 1.5;
      // Suppress excessive post-impact spin without overriding steering or teleporting.
      const angular = this.body.angvel();
      this.body.setAngvel({ x: angular.x * .45, y: angular.y * .65, z: angular.z * .45 }, true);
    }
    const next = this.body.linvel(), local = this.body.translation();
    const actual = Math.hypot(next.x, next.z);
    if (actual > MAX_SPEED) this.body.setLinvel({ x: next.x * MAX_SPEED / actual, y: next.y, z: next.z * MAX_SPEED / actual }, true);
    // Odometer integrates actual displacement, excluding resets and origin changes.
    this.distance += Math.hypot(local.x - p.x, local.z - p.z);
    const offset = roadOffset(local.x, this.progress);
    this.telemetry = { speed: Math.min(actual, MAX_SPEED) * 3.6, rpm: engineRpm(actual, this.gear, input.throttle), gear: this.gear, distance: this.distance, steer: this.steer, offroad: isOffroad(offset) };
    const q = this.body.rotation();
    // Recover from a rollover or extreme excursions, but never steer the car automatically.
    if (Math.abs(offset) > 45 || local.y < -2 || local.y > 4 || 1 - 2 * (q.x * q.x + q.z * q.z) < 0.2) { this.reset(); return; }
    if (Math.abs(local.z) > 2048) {
      this.origin -= local.z;
      this.body.setTranslation({ x: local.x, y: local.y, z: 0 }, true);
    }
  }
  /** Releases WASM allocations; headless tests construct independent worlds. */
  dispose(): void { this.world.free(); }
}
export async function initializePhysics(): Promise<void> { await RAPIER.init(); }
