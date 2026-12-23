import { cityFlyoverAt, cityParkingAt } from '../core/city.ts';
import { cityStationGarageAt } from '../core/city-station.ts';
import { ArticulatedRear } from './articulated-bus.ts';
import { vehicleProfile, type VehicleKind, type VehicleProfile } from '../core/vehicle.ts';
import { GarageExitColliders } from './garage-exit-colliders.ts';
import { garageExitAt } from '../core/garage-exit.ts';
import { TunnelColliders } from './tunnel-colliders.ts';
import { tunnelWetnessFactor } from '../core/tunnel.ts';
import { GarageColliders } from './garage-colliders.ts';
import { garageAt, garageLocal, GARAGE_ENTRY } from '../core/garage.ts';
import { BridgeColliders } from './bridge-colliders.ts';
import { bridgeAllowsHeight } from '../core/interchange.ts';
import type { FuelBay } from '../core/service-area.ts';
import { DEFAULT_WEATHER, weatherProfile, weatherBrakeFactor, type WeatherConditions, type WeatherSettings } from '../core/weather.ts';
import { workshopAccess } from '../core/workshop.ts';
import type { WorkshopAccess } from '../core/workshop.ts';
import type { PumpPose } from '../core/refuelling.ts';
import { pumpAccess } from '../core/refuelling.ts';
import type { PumpAccess } from '../core/refuelling.ts';
import { ServiceColliders } from './service-colliders.ts';
import { roadSurface, outsideRecoveryBounds } from '../core/road-network.ts';
import { VehicleCondition } from '../core/condition.ts';
import RAPIER from '@dimforge/rapier3d-compat';
import { LANE_WIDTH, OPPOSITE_CENTER, automaticGear, brakeImpulse, engineRpm, normalizeControls, resistanceForce, roadCenter, roadOffset, roadSlope, SHIFT_CUT, SHIFT_INTERVAL, smoothSteering, STEP, steeringAngle, VEHICLE_MASS, WHEEL_RADIUS } from '../core/driving.ts';
import { ASSISTANCE_FUEL, FuelTank, STARTING_FUEL } from '../core/fuel.ts';
import { freeEngineRpm, REVERSE_SPEED, VehicleOperation } from '../core/operation.ts';
import type { OperationResult, Selector } from '../core/operation.ts';
import { GuardrailColliders } from './guardrail-colliders.ts';
import { TrafficColliders } from './traffic-colliders.ts';
import type { TrafficVehicle } from '../traffic/traffic.ts';
import type { Controls, Telemetry } from '../core/driving.ts';

/** Rapier chassis with four raycast wheels. Local forward is -Z; +X is the driver's right. */
export class Car {
  readonly world: RAPIER.World;
  readonly body: RAPIER.RigidBody;
  private readonly chassis: RAPIER.Collider;
  readonly rear?:ArticulatedRear;
  private readonly trafficColliders: TrafficColliders;
  private readonly guardrails: GuardrailColliders;
  private readonly facilities: ServiceColliders;
  private readonly bridges: BridgeColliders;
  private readonly tunnels: TunnelColliders;
  get tunnelColliderCount():number { return this.tunnels.count; }
  private readonly garages: GarageColliders;
  private readonly garageExits: GarageExitColliders;
  get garageColliderCount():number {return this.garages.count;}
  get bridgeColliderCount():number { return this.bridges.count; }
  facilityContact = false;
  /** Contact entry for sound feedback; never passed to traffic AI as a vehicle ID. */
  guardrailContact = false;
  contactIds: readonly string[] = [];
  collisionTime = 0;
  recoveryCount = 0;
  private readonly wheels: RAPIER.DynamicRayCastVehicleController;
  private weather = weatherProfile(DEFAULT_WEATHER);
  setWeather(settings: Readonly<WeatherSettings>, conditions?: Readonly<WeatherConditions>): void { this.weather = weatherProfile(settings, conditions); }
  private gear = 1;
  private shiftRemaining = 0;
  private steer = 0;
  private distance = 0;
  private origin = 0;
  private readonly fuel: FuelTank;
  private readonly operation: VehicleOperation;
  private readonly condition = new VehicleCondition();
  telemetry: Telemetry;
  readonly profile: Readonly<VehicleProfile>;
  doorsHeld = false;
  private readonly spawn?: {x:number;progress:number;yaw:number};
  constructor(initialFuel = STARTING_FUEL, kind: VehicleKind = 'car', spawn?: {x:number;progress:number;yaw:number}, doubleDecker=false,articulated=false) {
    this.spawn=spawn;
    this.profile = vehicleProfile(kind,doubleDecker,articulated);
    const spec = this.profile;
    this.fuel = new FuelTank(initialFuel, kind === 'bus' ? 150 : undefined);
    this.operation = new VehicleOperation(!this.fuel.empty);
    this.telemetry = { speed: 0, rpm: this.operation.telemetry.running ? 850 : 0, gear: 1, distance: 0, steer: 0, offroad: false, fuel: this.fuel.telemetry, operation: this.operation.telemetry, condition: this.condition.telemetry };
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    // Ground-level roads share a flat collider; overpasses stream separate decks.
    this.garages = new GarageColliders(this.world);
    this.garageExits = new GarageExitColliders(this.world);
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, spec.spawnY, 0)
      .setCcdEnabled(true).setLinearDamping(0).setAngularDamping(0.7).setCanSleep(false));
    this.chassis = this.world.createCollider(RAPIER.ColliderDesc.cuboid(spec.halfWidth, spec.halfHeight, spec.halfLength).setMass(spec.mass).setRestitution(0), this.body);
    this.trafficColliders = new TrafficColliders(this.world);
    this.guardrails = new GuardrailColliders(this.world);
    this.facilities = new ServiceColliders(this.world);
    this.bridges = new BridgeColliders(this.world);
    this.tunnels = new TunnelColliders(this.world);
    this.wheels = this.world.createVehicleController(this.body);
    this.wheels.indexUpAxis = 1;
    // In Rapier 0.18.2 this is an unusual setter name, not a method.
    this.wheels.setIndexForwardAxis = 2;
    // +Y contact normal crossed with +X axle gives -Z forward traction.
    for (const z of [-spec.wheelbase / 2, spec.wheelbase / 2]) for (const x of [-spec.trackHalf, spec.trackHalf]) {
      this.wheels.addWheel({ x, y: spec.wheelY, z }, { x: 0, y: -1, z: 0 }, { x: 1, y: 0, z: 0 }, 0.36, spec.wheelRadius);
      const i = this.wheels.numWheels() - 1;
      this.wheels.setWheelSuspensionStiffness(i, 42);
      this.wheels.setWheelSuspensionCompression(i, 4.5);
      this.wheels.setWheelSuspensionRelaxation(i, 5.5);
      this.wheels.setWheelMaxSuspensionTravel(i, 0.20);
      this.wheels.setWheelFrictionSlip(i, 3.2);
      this.wheels.setWheelMaxSuspensionForce(i, 11000 * spec.mass / VEHICLE_MASS);
    }
    if(spec.articulated)this.rear=new ArticulatedRear(this.world,this.body);
    this.reset(true);
    // Initialize collider positions/broad phase before the first suspension raycast.
    this.world.step();
  }
  /** Place a stopped vehicle at a surveyed loading bay or saved coordinate.
   * Keep the rigid body, fuel and condition; synchronize streamed colliders. */
  relocate(x:number,progress:number,y:number,yaw:number,sync=true):void{
    const local=this.origin-progress;
    if(sync&&Math.abs(local)>2048){this.rear?.rebase(local);this.origin=progress;}
    this.body.setTranslation({x,y,z:this.origin-progress},true);
    this.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    this.body.setLinvel({x:0,y:0,z:0},true);this.body.setAngvel({x:0,y:0,z:0},true);
    if(sync){
      this.rear?.reset(this.body,yaw);this.trafficColliders.sync([],this.origin,progress);
      this.guardrails.sync(progress,this.origin);this.facilities.sync(progress,this.origin,x);
      this.bridges.sync(progress,this.origin);this.tunnels.sync(progress,this.origin);
      this.garages.sync(progress,this.origin);this.garageExits.sync(progress,this.origin);
    }
    this.telemetry={...this.telemetry,speed:0,steer:0};
  }
  restoreCondition(health:number,temperature:number,distance:number):void{
    this.condition.restore(health,temperature);this.distance=distance;
    if(this.condition.disabled)this.operation.stopEngine();
    this.telemetry={...this.telemetry,distance};this.refreshOperation();
  }
  /** Global longitudinal coordinate; the local physics origin is periodically rebased. */
  get progress(): number { return this.origin - this.body.translation().z; }
  get worldOrigin(): number { return this.origin; }
  get groundedWheels(): number {
    let count = 0;
    for (let i = 0; i < 4; i++) if (this.wheels.wheelIsInContact(i)) count++;
    return count+(this.rear?.groundedWheels??0);
  }
  reset(initial = false): void {
    if (!initial) this.recoveryCount++;
    this.contactIds = []; this.collisionTime = 0;
    this.guardrailContact = false; this.guardrails.clearContact();
    this.facilityContact = false; this.facilities.clearContact(); this.bridges.clearContact(); this.tunnels.clearContact(); this.garages.clearContact(); this.garageExits.clearContact();
    this.trafficColliders.sync([], this.origin, this.progress);
    const s = this.spawn?.progress ?? (initial ? 0 : this.progress);
    this.guardrails.sync(s, this.origin);
    this.facilities.sync(s, this.origin, this.spawn?.x??this.body.translation().x);
    this.bridges.sync(s,this.origin);
    this.tunnels.sync(s,this.origin);
    this.garages.sync(s,this.origin);
    this.garageExits.sync(s,this.origin);
    const slope = roadSlope(s), old=this.body.translation();
    const opposite=!initial&&roadOffset(old.x,s)<OPPOSITE_CENTER/2;
    const heading = this.spawn?.yaw ?? (-Math.atan(slope)+(opposite?Math.PI:0));
    const lane=opposite?OPPOSITE_CENTER-LANE_WIDTH:LANE_WIDTH;
    this.body.setTranslation({ x: this.spawn?.x ?? (roadCenter(s) + lane * Math.hypot(1, slope)), y: this.profile.spawnY, z: this.origin - s }, true);
    this.body.setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.rear?.reset(this.body,heading);
    this.gear = 1; this.steer = 0; this.shiftRemaining = 0;
    for (let i = 0; i < 4; i++) {
      this.wheels.setWheelSteering(i, 0);
      this.wheels.setWheelEngineForce(i, 0);
      this.wheels.setWheelBrake(i, 0);
    }
    this.fuel.clearFlow();
    this.telemetry = { speed: 0, rpm: this.operation.telemetry.running ? 850 : 0, gear: this.operation.telemetry.selector === 'D' ? 1 : 0, distance: this.distance, steer: 0, offroad: false, fuel: this.fuel.telemetry, operation: this.operation.telemetry, condition: this.condition.telemetry };
  }
  /** Emergency fuel is available only when the tank is empty and the car has stopped.
   * This temporary safety net will coexist with regular petrol stations in v0.4.0.
   */
  requestRoadsideAssistance(): boolean {
    const v = this.body.linvel();
    if (!this.fuel.empty || Math.hypot(v.x, v.z) >= 1 / 3.6) return false;
    this.fuel.refuel(ASSISTANCE_FUEL);
    if (!this.condition.disabled) this.operation.restoreFuel();
    this.telemetry = { ...this.telemetry, rpm: this.operation.telemetry.running ? 850 : 0, fuel: this.fuel.telemetry, operation: this.operation.telemetry, condition: this.condition.telemetry };
    return true;
  }
  /** Inspect the actual chassis pose, not the rounded dashboard speed. */
  private get servicePose(): PumpPose {
    const q = this.body.rotation(), p = this.body.translation(), v = this.body.linvel();
    const forwardX = -2 * (q.x * q.z + q.w * q.y), forwardZ = -(1 - 2 * (q.x * q.x + q.y * q.y));
    return { progress: this.progress, x: p.x, yaw: Math.atan2(-forwardX, -forwardZ),
      upright: 1 - 2 * (q.x * q.x + q.z * q.z), speed: Math.hypot(v.x,v.y,v.z) };
  }
  private pumpOccupied: (bay: FuelBay) => boolean = () => false;
  setPumpOccupancy(check: (bay: FuelBay) => boolean): void { this.pumpOccupied = check; }
  get pumpAccess(): PumpAccess { return pumpAccess(this.profile.kind==='bus'?{...this.servicePose, upright:0}:this.servicePose, this.operation.telemetry, this.fuel.telemetry, this.pumpOccupied); }
  get workshopAccess(): WorkshopAccess { return workshopAccess(this.profile.kind==='bus'?{...this.servicePose, upright:0}:this.servicePose, this.operation.telemetry, this.condition.telemetry, this.pumpOccupied); }
  /** Recheck the actual bay before each increment. Never restart or refuel. */
  repairAtWorkshop(dt: number, bayId: string) {
    const access = this.workshopAccess;
    if (access.status !== 'ready' || access.bay?.id !== bayId || !this.condition.workshopStep(dt)) return undefined;
    this.refreshOperation();
    return this.condition.telemetry;
  }
  /** Only the selected stationary, parked, engine-off bay may deliver fuel.
   * Unlike emergency assistance this never restarts the engine. */
  refuelAtPump(litres: number, bayId: string): number {
    const access = this.pumpAccess;
    if (access.status !== 'ready' || access.bay?.id !== bayId) return 0;
    const added = this.fuel.refuel(litres);
    this.refreshOperation();
    return added;
  }
  /** Repairs are independent of fuel and require a stopped car. Ordinary recovery never repairs. */
  requestEmergencyRepair(): boolean {
    if (this.planarSpeed >= 1 / 3.6) return false;
    const wasDisabled = this.condition.disabled;
    if (!this.condition.repair()) return false;
    if (wasDisabled && !this.fuel.empty) this.operation.restoreFuel();
    this.refreshOperation();
    return true;
  }
  private get planarSpeed(): number { const v = this.body.linvel(); return Math.hypot(v.x, v.z); }
  /** Use chassis-relative speed, not world Z, for reverse and directional torque. */
  private forwardSpeed(): number {
    const q = this.body.rotation(), v = this.body.linvel();
    return v.x * (-2 * (q.x * q.z + q.w * q.y)) + v.z * (-1 + 2 * (q.x * q.x + q.y * q.y));
  }
  private refreshOperation(): void {
    this.telemetry = { ...this.telemetry, gear: this.operation.telemetry.selector === 'D' ? this.gear : 0,
      rpm: this.operation.telemetry.running ? Math.max(850, this.telemetry.rpm) : 0,
      fuel: this.fuel.telemetry, operation: this.operation.telemetry, condition: this.condition.telemetry };
  }
  selectGear(selector: Selector, accelerator: number): OperationResult {
    const previous = this.operation.telemetry.selector;
    const result = this.operation.select(selector, this.planarSpeed, accelerator);
    if (result === 'ok' && previous !== selector) { this.gear = 1; this.shiftRemaining = 0; this.refreshOperation(); }
    return result;
  }
  toggleIgnition(brake: number): OperationResult {
    if (this.condition.disabled && !this.operation.telemetry.running) return 'damaged';
    const result = this.operation.toggleIgnition(this.planarSpeed, brake, !this.fuel.empty);
    if (result === 'ok') { this.fuel.clearFlow(); this.refreshOperation(); }
    return result;
  }
  toggleParkingBrake(brake: number): OperationResult {
    const result = this.operation.toggleParkingBrake(this.planarSpeed, brake);
    if (result === 'ok') this.refreshOperation();
    return result;
  }
  get trafficColliderCount(): number { return this.trafficColliders.count; }
  get guardrailColliderCount(): number { return this.guardrails.count; }
  get facilityColliderCount(): number { return this.facilities.count; }
  step(rawInput: Controls, vehicles: readonly TrafficVehicle[] = []): void {
    this.trafficColliders.sync(vehicles, this.origin, this.progress);
    this.guardrails.sync(this.progress, this.origin);
    this.facilities.sync(this.progress, this.origin, this.body.translation().x);
    this.bridges.sync(this.progress,this.origin);
    this.tunnels.sync(this.progress,this.origin);
    this.garages.sync(this.progress,this.origin);
    this.garageExits.sync(this.progress,this.origin);
    this.collisionTime = Math.max(0, this.collisionTime - STEP);
    const input = normalizeControls(this.doorsHeld ? { ...rawInput, throttle:0, brake:1 } : rawInput);
    const spec = this.profile;
    // An empty tank disables engine torque, not steering or the service brakes.
    if (this.fuel.empty) this.operation.exhaustFuel();
    if (this.condition.disabled) this.operation.stopEngine();
    if (!this.operation.telemetry.running) input.throttle = 0;
    const p = this.body.translation(), v = this.body.linvel();
    const speed = Math.hypot(v.x, v.z);
    const offroad = roadSurface(this.progress, roadOffset(p.x, this.progress),p.y) === 'grass';
    const garage=garageAt(this.progress,p.x,p.y);
    const dryGarage=(p.y<0&&!!cityStationGarageAt(this.progress,p.x,p.y))||(!!garage&&garageLocal(garage.garage,p.x,this.progress).u>=GARAGE_ENTRY&&p.y<0)||!!garageExitAt(this.progress,p.x,p.y)?.covered;
    const wetnessFactor=tunnelWetnessFactor(this.progress,roadOffset(p.x,this.progress),p.y);
    const weather=dryGarage?weatherProfile(DEFAULT_WEATHER):{
      ...this.weather, grip:1-(1-this.weather.grip)*wetnessFactor,
      braking:1-(1-this.weather.braking)*wetnessFactor,
    };
    this.steer = smoothSteering(this.steer, input.steer, STEP);
    this.shiftRemaining = Math.max(0, this.shiftRemaining - STEP);
    if (this.operation.telemetry.running && this.operation.telemetry.selector === 'D' && this.shiftRemaining === 0) {
      const nextGear = automaticGear(speed * WHEEL_RADIUS / spec.wheelRadius, this.gear, input.throttle);
      if (nextGear !== this.gear) { this.gear = nextGear; this.shiftRemaining = SHIFT_INTERVAL; }
    }
    const operation = this.operation.telemetry;
    const shifting = operation.selector === 'D' && this.shiftRemaining > SHIFT_INTERVAL - SHIFT_CUT;
    const effectiveThrottle = shifting ? 0 : input.throttle;
    const requestedForce = this.operation.force(this.forwardSpeed(), this.gear, effectiveThrottle) * (offroad ? .35 : 1) * this.condition.telemetry.powerFactor * spec.forceScale * (spec.kind === 'bus' ? Math.max(0, Math.min(1,(spec.maxSpeed-speed)/(5/3.6))) : 1);
    const rpmFor = (v: number) => !this.operation.telemetry.running ? 0 :
      this.operation.coupled && !this.operation.held ? engineRpm(v * WHEEL_RADIUS / spec.wheelRadius, operation.selector === 'D' ? this.gear : 1, effectiveThrottle) : freeEngineRpm(effectiveThrottle);
    const delivered = this.fuel.burn({ speed: this.operation.coupled && !this.operation.held ? speed : 0,
      wheelForce: Math.abs(requestedForce) * 2, rpm: rpmFor(speed), throttle: effectiveThrottle }, STEP);
    if (this.fuel.empty) this.operation.exhaustFuel();
    const force = requestedForce * delivered;
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      // A negative rotation about +Y turns the -Z forward vector towards +X (right).
      this.wheels.setWheelSteering(i, front ? -steeringAngle(this.steer, speed, spec.wheelbase, spec.maxSteer, spec.kind === 'bus' ? 2.5 : 4.8) : 0);
      this.wheels.setWheelEngineForce(i, front ? 0 : force);
      this.wheels.setWheelBrake(i, brakeImpulse(this.operation.brake(input.brake), front) * spec.mass / VEHICLE_MASS * spec.brakeScale * weatherBrakeFactor(weather, this.operation.held));
      this.wheels.setWheelFrictionSlip(i, (offroad ? 1.2 : 3.2) * this.condition.telemetry.gripFactor * weather.grip);
    }
    // Explicit drag, rather than generic rigid-body damping; cap the impulse so it cannot reverse motion.
    if (speed > 0.0001) {
      const impulse = Math.min(spec.mass * speed, spec.mass / VEHICLE_MASS * resistanceForce(speed, offroad, this.operation.coupled && this.operation.telemetry.running && input.throttle === 0) * STEP);
      this.body.applyImpulse({ x: -v.x / speed * impulse, y: 0, z: -v.z / speed * impulse }, true);
    }
    // Suspension rays must not treat the top of a roadside barrier as drivable ground.
    const drivable=(collider:RAPIER.Collider)=>!this.guardrails.contains(collider) && !this.facilities.contains(collider) && !this.bridges.containsBarrier(collider) && !this.garages.containsBarrier(collider) && !this.garageExits.containsBarrier(collider) && !this.tunnels.contains(collider);
    this.wheels.updateVehicle(STEP, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC,undefined,drivable);
    this.rear?.step(this.operation.brake(input.brake),(offroad?1.2:3.2)*this.condition.telemetry.gripFactor*weather.grip,weatherBrakeFactor(weather,this.operation.held),drivable);
    // Sample immediately before the solver to exclude ordinary propulsion and braking.
    const preImpact = this.body.linvel();
    this.world.step();
    this.contactIds = this.trafficColliders.contacts(this.chassis,this.rear?.collider);
    const rail = this.guardrails.contact(this.chassis,this.rear?.collider);
    this.guardrailContact = rail.entered;
    const station = this.facilities.contact(this.chassis,this.rear?.collider), bridge = this.bridges.contact(this.chassis,this.rear?.collider), garageContact = this.garages.contact(this.chassis,this.rear?.collider);
    const tunnelContact=this.tunnels.contact(this.chassis,this.rear?.collider), exitContact=this.garageExits.contact(this.chassis,this.rear?.collider);
    const facility = {touching:station.touching||bridge.touching||garageContact.touching||tunnelContact.touching||exitContact.touching,entered:station.entered||bridge.entered||garageContact.entered||tunnelContact.entered||exitContact.entered};
    this.facilityContact = facility.entered;
    if (this.contactIds.length || rail.touching || facility.touching) {
      this.collisionTime = 1.5;
      // Suppress excessive post-impact spin without overriding steering or teleporting.
      const angular = this.body.angvel();
      this.body.setAngvel({ x: angular.x * .45, y: angular.y * .65, z: angular.z * .45 }, true);
    }
    const next = this.body.linvel(), local = this.body.translation();
    if (this.contactIds.length || rail.touching || facility.touching) {
      this.condition.impact(Math.hypot(next.x - preImpact.x, next.z - preImpact.z));
    }
    const actual = Math.hypot(next.x, next.z);
    this.condition.step({ running: this.operation.telemetry.running, speed: actual, rpm: rpmFor(actual), throttle: effectiveThrottle }, STEP);
    if (this.condition.disabled) { this.operation.stopEngine(); this.fuel.clearFlow(); }
    const limit = operation.selector === 'R' && this.forwardSpeed() < 0 ? REVERSE_SPEED : spec.maxSpeed;
    if (actual > limit) this.body.setLinvel({ x: next.x * limit / actual, y: next.y, z: next.z * limit / actual }, true);
    // Odometer integrates actual displacement, excluding resets and origin changes.
    const travelled = Math.hypot(local.x - p.x, local.z - p.z);
    this.distance += travelled;
    this.fuel.recordDistance(travelled);
    const offset = roadOffset(local.x, this.progress);
    this.telemetry = { speed: Math.min(actual, limit) * 3.6, rpm: rpmFor(Math.min(actual, limit)), gear: operation.selector === 'D' ? this.gear : 0, distance: this.distance, steer: this.steer, offroad: roadSurface(this.progress, offset,local.y) === 'grass', fuel: this.fuel.telemetry, operation: this.operation.telemetry, condition: this.condition.telemetry };
    const q = this.body.rotation();
    // Recover from a rollover or extreme excursions, but never steer the car automatically.
    if (outsideRecoveryBounds(this.progress, offset) || (local.y < -2 && !garageAt(this.progress,local.x,local.y)&&!garageExitAt(this.progress,local.x,local.y)&&!cityStationGarageAt(this.progress,local.x,local.y)) || (local.y > 4 && !bridgeAllowsHeight(this.progress,offset,local.y) && !cityFlyoverAt(this.progress,local.x,local.y) && !cityParkingAt(this.progress,local.x,local.y)) || 1 - 2 * (q.x * q.x + q.z * q.z) < 0.2) { this.reset(); return; }
    if (Math.abs(local.z) > 2048) {
      this.rear?.rebase(local.z);
      this.origin -= local.z;
      this.body.setTranslation({ x: local.x, y: local.y, z: 0 }, true);
      this.guardrails.sync(this.progress, this.origin);
      this.facilities.sync(this.progress, this.origin, this.body.translation().x);
      this.bridges.sync(this.progress,this.origin);
      this.tunnels.sync(this.progress,this.origin);
      this.garages.sync(this.progress,this.origin);
      this.garageExits.sync(this.progress,this.origin);
    }
  }
  /** Releases WASM allocations; headless tests construct independent worlds. */
  dispose(): void { this.world.free(); }
}
export async function initializePhysics(): Promise<void> { await RAPIER.init(); }
