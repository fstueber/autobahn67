import { CityParkingTraffic, MAX_CITY_PARKING_TRAFFIC } from './city-parking-traffic.ts';
import { CityTraffic, MAX_CITY_TRAFFIC } from './city-traffic.ts';
import { CityTransitTraffic, MAX_CITY_TRANSIT_TRAFFIC, MAX_SUBURBAN_BUSES } from './city-transit.ts';
import { TransitTraffic, MAX_TRANSIT_TRAFFIC } from './transit-traffic.ts';
import { tunnelAt, tunnelWetnessFactor } from '../core/tunnel.ts';
import { GarageTraffic, MAX_GARAGE_TRAFFIC } from './garage-traffic.ts';
import { motorwayLimit } from '../core/regulations.ts';
import { VillageTraffic, MAX_VILLAGE_TRAFFIC } from './village-traffic.ts';
import { VEHICLE_LENGTH, type VehicleKind } from './vehicle-types.ts';
export { VEHICLE_LENGTH, VEHICLE_WIDTH, type VehicleKind } from './vehicle-types.ts';
import { RuralTraffic, MAX_RURAL_TRAFFIC } from './rural-traffic.ts';
import { advanceBreakdown, BREAKDOWN_FIRST, BREAKDOWN_INTERVAL, BREAKDOWN_MIN_STOP, BREAKDOWN_MAX_STOP, BREAKDOWN_DECELERATION, BREAKDOWN_WARNING_RANGE, type TrafficBreakdown } from './breakdown.ts';
import { StationTraffic } from './station-traffic.ts';
import { MAX_STATION_TRAFFIC } from './station-limits.ts';
import { SKID_DURATION, SKID_COOLDOWN, SKID_MIN_SPEED, skidChance, skidMotion, type TrafficSkid } from './skid.ts';
import type { WeatherConditions } from '../core/weather.ts';
import type { Signal } from '../core/equipment.ts';
import { LANE_WIDTH, OPPOSITE_CENTER, roadCenter, roadSlope, STEP } from '../core/driving.ts';
import { seededRandom } from '../core/scenery.ts';
import { advanceDriver, driverAcceleration, weatherDriver } from './driver.ts';
import type { DriverProfile, Leader } from './driver.ts';
import { INDICATOR_LEAD, LANE_CHANGE_DURATION, LANE_CHANGE_COOLDOWN, laneChangeMotion, laneChangeScore, laneChangeVelocity } from './lane-change.ts';
import type { LaneChange, Follower } from './lane-change.ts';

export const TRAFFIC_BEHIND = 160;
export const TRAFFIC_AHEAD = 780;
export const MAX_TRAFFIC = 48;
export const MAX_SCENE_TRAFFIC = MAX_TRAFFIC + 2 * MAX_STATION_TRAFFIC + MAX_RURAL_TRAFFIC + MAX_VILLAGE_TRAFFIC + MAX_GARAGE_TRAFFIC + MAX_TRANSIT_TRAFFIC + MAX_CITY_TRAFFIC + MAX_CITY_TRANSIT_TRAFFIC + MAX_SUBURBAN_BUSES + MAX_CITY_PARKING_TRAFFIC;
const BUFFER = 80;
const MAX_PER_LANE = MAX_TRAFFIC / 6;
const JITTER = 12;
export type Direction = 1 | -1;
export function trafficWindow(center:number,direction:Direction=1,buffer=0):{from:number;to:number}{
  return direction===1?{from:center-TRAFFIC_BEHIND-buffer,to:center+TRAFFIC_AHEAD+buffer}:
    {from:center-TRAFFIC_AHEAD-buffer,to:center+TRAFFIC_BEHIND+buffer};
}
export interface TrafficVehicle {
  readonly id: string;
  readonly kind: VehicleKind;
  readonly role?: 'taxi'|'delivery'|'municipal'|'emergency';
  readonly direction: Direction;
  /** Lane number in the traffic's own direction, 0 = rightmost. */
  readonly lane: number;
  readonly progress: number;
  readonly offset: number;
  /** Longitudinal speed in m/s, positive for either direction. */
  readonly speed: number;
  readonly color: number;
  readonly profile: DriverProfile;
  readonly acceleration: number;
  readonly braking: boolean;
  /** Source lane remains reserved until the manoeuvre finishes. */
  readonly change?: LaneChange;
  readonly cooldown?: number;
  readonly lateralSpeed?: number;
  readonly contactYield?: number;
  readonly skid?: TrafficSkid;
  readonly breakdown?: TrafficBreakdown;
  readonly hazardOn?: boolean;
  /** Exact tangent for station manoeuvres, shared by renderer and colliders. */
  readonly poseYaw?: number;
  /** Pitch on sloped garage ramps, positive when the nose points uphill. */
  readonly posePitch?: number;
  /** Height of a stacked road surface, zero for existing traffic. */
  readonly groundY?: number;
  /** -1 left, +1 right, in the driver's own direction. */
  readonly indicator?: -1 | 1;
  readonly indicatorOn?: boolean;
}
/** Player projected onto the same road coordinate as AI traffic. */
export interface TrafficPlayer {
  readonly progress: number;
  readonly offset: number;
  /** Signed derivative of progress, positive along the player's normal carriageway. */
  readonly speed: number;
  readonly signal?: Signal;
  readonly viewDirection?: Direction;
  readonly halfLength?:number;
  readonly halfWidth?:number;
  readonly walker?: { x:number; progress:number };
  readonly garagePlayer?: {x:number;progress:number;y:number};
}
interface Lane {
  direction: Direction;
  lane: number;
  offset: number;
  speed: number;
  spacing: number;
  phase: number;
}
const COLORS = [0xa62b30, 0x315b91, 0xb9c1c8, 0x29313b, 0xeeeeea, 0xc9a63b, 0x426b58, 0x777d85];
const SPEEDS = [85, 115, 145];
const SPACINGS = [160, 185, 240];
const PHASES = [65, 105, 155];
const LANES: Lane[] = ([1, -1] as const).flatMap(direction => SPEEDS.map((kmh, lane) => ({
  direction, lane,
  offset: (direction === 1 ? 0 : OPPOSITE_CENTER) + direction * (1 - lane) * LANE_WIDTH,
  speed: kmh / 3.6, spacing: SPACINGS[lane], phase: PHASES[lane] + (direction === -1 ? 34 : 0),
})));
const finitePlayer = (player: TrafficPlayer) => Number.isFinite(player.progress) && Number.isFinite(player.offset) && Number.isFinite(player.speed);
export const laneOffset = (direction: Direction, lane: number) => (direction === 1 ? 0 : OPPOSITE_CENTER) + direction * (1 - lane) * LANE_WIDTH;
export const occupiesLane = (v: TrafficVehicle, lane: number) => v.lane === lane || v.change?.target === lane;
/** Predict the adjacent lane in the player's actual motorway direction.
 * Hazards and backing up do not reserve a lane. */
export function playerSignalsTowardLane(player: TrafficPlayer, direction: Direction, lane: number): boolean {
  if (direction !== (player.viewDirection??1) || direction*player.speed < 0 || (player.signal !== 'left' && player.signal !== 'right')) return false;
  const center=direction===1?0:OPPOSITE_CENTER;
  const current = Math.round(1 - direction*(player.offset-center) / LANE_WIDTH);
  if (current < 0 || current > 2) return false;
  const target = current + (player.signal === 'left' ? 1 : -1);
  return target >= 0 && target <= 2 && lane === target;
}
const halfLength = (v: TrafficVehicle) => VEHICLE_LENGTH[v.kind] / 2;

/** Stateful, fixed-step traffic. Six lane populations share a bounded global budget.
 * Spawn/despawn occur outside the visible window, and rendering never mutates state.
 * IDs remain stable while a vehicle is active, including floating-origin changes.
 * Reproducibility depends on the seed AND the sequence of player simulation inputs.
 */
export class Traffic {
  private ticks = 0;
  private weatherRisk = 0;
  private nextSkidTick = 0;
  private nextBreakdownTick = Math.ceil(BREAKDOWN_FIRST / STEP);
  private readonly incidentRandom: () => number;
  private readonly skidRandom: () => number;
  private center = 0;
  private direction:Direction=1;
  get viewDirection():Direction{return this.direction;}
  private serial = 0;
  private streams: TrafficVehicle[][] = LANES.map(() => []);
  readonly stations: StationTraffic;
  readonly oppositeStations: StationTraffic;
  readonly transit = new TransitTraffic();
  readonly city = new CityTraffic();
  readonly cityTransit = new CityTransitTraffic();
  readonly cityParking = new CityParkingTraffic();
  readonly rural = new RuralTraffic();
  readonly village = new VillageTraffic();
  readonly garage = new GarageTraffic();
  private readonly seed: number;
  private readonly allowLaneChanges: boolean;
  constructor(seed = 2026, allowLaneChanges = true) { this.allowLaneChanges = allowLaneChanges; this.seed = seed; this.stations = new StationTraffic(seed); this.oppositeStations=new StationTraffic(seed,-1); this.skidRandom = seededRandom(seed ^ 0x51c0a91); this.incidentRandom = seededRandom(seed ^ 0x9a527f13); this.populate(0); }
  private timeOffset=0;
  get time(): number { return this.ticks * STEP+this.timeOffset; }
  restoreTime(time:number){this.timeOffset=Math.max(0,time)-this.ticks*STEP;}
  get activeCount(): number { return this.streams.reduce((n, lane) => n + lane.length, 0); }

  private makeVehicle(index: number, progress: number, slot?: number): TrafficVehicle {
    const lane = LANES[index];
    const serial = this.serial++;
    const rng = seededRandom(this.seed ^ Math.imul(slot ?? serial, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b) ^ (slot === undefined ? 0x7812a02b : 0));
    const choice = rng();
    const kind: VehicleKind = lane.lane === 0 && choice < .45 ? 'truck' : choice < .70 ? 'sedan' : 'hatchback';
    const color = COLORS[Math.floor(rng() * COLORS.length)];
    const truck = kind === 'truck';
    const profile: DriverProfile = {
      desiredSpeed: truck ? (78 + rng() * 12) / 3.6 : lane.speed * (.85 + rng() * .30),
      acceleration: truck ? .55 + rng() * .45 : 1.1 + rng() * 1.0,
      comfortableBraking: truck ? 1.4 + rng() * .6 : 1.8 + rng() * .8,
      headway: truck ? 1.9 + rng() * .6 : 1.35 + rng() * .65,
      minimumGap: truck ? 3 : 2,
      emergencyBraking: truck ? 5 : 7,
    };
    return { id: `${index}:${serial}`, kind, direction: lane.direction, lane: lane.lane, progress,
      offset: lane.offset, speed: Math.min(profile.desiredSpeed * (.84 + rng() * .12), (motorwayLimit(progress,lane.direction)??Infinity)/3.6), color, profile, acceleration: 0, braking: false };
  }

  /** Seed around the current road coordinate. Used on initial load or large teleports. */
  private populate(center: number): void {
    const {from,to}=trafficWindow(center,this.direction,BUFFER);
    this.streams = LANES.map((lane, index) => {
      const result: TrafficVehicle[] = [];
      const first = Math.ceil((from - lane.phase - JITTER) / lane.spacing);
      const last = Math.floor((to - lane.phase + JITTER) / lane.spacing);
      for (let slot = first; slot <= last && result.length < MAX_PER_LANE; slot++) {
        const rng = seededRandom(this.seed ^ Math.imul(slot, 0x7f4a7c15) ^ Math.imul(index + 1, 0x85ebca6b));
        const progress = lane.phase + slot * lane.spacing + (rng() * 2 - 1) * JITTER;
        if (progress < from || progress > to || Math.abs(progress - center) < 45 || this.transit.motorway.some(v=>lane.direction===1&&lane.lane===0&&Math.abs(v.progress-progress)<40)) continue;
        result.push(this.makeVehicle(index, progress, slot));
      }
      return result;
    });
    this.center = center;
  }

  /** Change the asymmetric viewing window without replacing nearby traffic.
   * Seed only the newly exposed distant region; retain all overlapping IDs. */
  private reorient(center:number,direction:Direction):void {
    const old=trafficWindow(this.center,this.direction,BUFFER),next=trafficWindow(center,direction,BUFFER);
    this.direction=direction;
    const retained=this.activeVehicles().filter(v=>v.progress>=next.from&&v.progress<=next.to);
    for(let i=0;i<LANES.length;i++){
      const lane=LANES[i],first=Math.ceil((next.from-lane.phase-JITTER)/lane.spacing),last=Math.floor((next.to-lane.phase+JITTER)/lane.spacing);
      for(let slot=first;slot<=last&&retained.length<MAX_TRAFFIC-this.rural.transferCount;slot++){
        const rng=seededRandom(this.seed^Math.imul(slot,0x7f4a7c15)^Math.imul(i+1,0x85ebca6b));
        const p=lane.phase+slot*lane.spacing+(rng()*2-1)*JITTER;
        if(p<next.from||p>next.to||p>=old.from&&p<=old.to||Math.abs(p-center)<TRAFFIC_BEHIND)continue;
        const occupants=[...retained,...this.transit.motorway].filter(v=>v.direction===lane.direction&&occupiesLane(v,lane.lane));
        if(occupants.length<MAX_PER_LANE&&occupants.every(v=>Math.abs(v.progress-p)>=lane.spacing*.7))retained.push(this.makeVehicle(i,p,slot));
      }
    }
    this.streams=LANES.map(l=>retained.filter(v=>v.direction===l.direction&&v.lane===l.lane));
  }

  /** Return a stable snapshot of all active vehicles, including streaming margins. */
  activeVehicles(): TrafficVehicle[] { return this.streams.flat(); }

  /** Shared scene and collision fleet, with a separate station budget. */
  allVehicles(): TrafficVehicle[] { return [...this.activeVehicles(), ...this.stations.vehicles,...this.oppositeStations.vehicles, ...this.rural.vehicles, ...this.village.vehicles, ...this.garage.vehicles, ...this.transit.vehicles, ...this.city.vehicles, ...this.cityTransit.vehicles, ...this.cityParking.vehicles]; }
  sampleScene(progress: number): TrafficVehicle[] {
    if (!Number.isFinite(progress)) return [];
    const {from,to}=trafficWindow(progress,this.direction);
    return [...this.sample(progress), ...[...this.stations.vehicles,...this.oppositeStations.vehicles,...this.rural.vehicles,...this.village.vehicles,...this.garage.vehicles, ...this.transit.vehicles,...this.city.vehicles,...this.cityTransit.vehicles,...this.cityParking.vehicles].filter(v=>v.progress>=from && v.progress<=to)];
  }

  /** Request a breakdown for an existing motorway vehicle. Also used by the
   * automatic incident scheduler; never insert an obstacle into occupied space. */
  startBreakdown(id: string, stopSeconds = BREAKDOWN_MIN_STOP): boolean {
    if (!Number.isFinite(stopSeconds) || this.activeVehicles().some(v => v.breakdown || v.skid)) return false;
    const car = this.activeVehicles().find(v => v.id === id);
    if (!car || car.change || car.speed < 8 || (car.contactYield ?? 0) > 0) return false;
    const remaining = Math.max(BREAKDOWN_MIN_STOP, Math.min(BREAKDOWN_MAX_STOP, stopSeconds));
    this.streams = this.streams.map(lane => lane.map(v => v.id === id ? { ...v, breakdown: { remaining, elapsed: 0 }, hazardOn: true } : v));
    this.nextBreakdownTick = this.ticks + Math.ceil(BREAKDOWN_INTERVAL / STEP);
    return true;
  }

  /** Read-only warning, measured to the rear of the slow queue where possible. */
  incidentAhead(progress: number): { distance: number; lane: number; queued: number } | undefined {
    if (!Number.isFinite(progress)) return;
    const cars = this.activeVehicles();
    const incident = cars.find(v => v.direction === 1 && v.breakdown && v.progress > progress);
    if (!incident) return;
    let tail = incident.progress - halfLength(incident), queued = 0;
    const followers = cars.filter(v => v.direction === 1 && v.id !== incident.id && occupiesLane(v, incident.lane) && v.progress < incident.progress)
      .sort((a,b) => b.progress-a.progress);
    for (const v of followers) {
      if (tail - (v.progress + halfLength(v)) > 35 || v.speed > 8) break;
      tail = v.progress - halfLength(v); queued++;
    }
    // Inside the queue, report zero distance until the obstruction is passed.
    const distance = Math.max(0, tail - progress);
    if (distance <= BREAKDOWN_WARNING_RANGE) return { distance, lane: incident.lane, queued };
  }

  /** Clear nearby traffic on explicit player recovery, not during normal driving. */
  clearNear(progress: number): void {
    this.city.clearNear(progress);
    this.cityTransit.clearNear(progress);
    this.cityParking.clearNear(progress);
    this.rural.clearNear(progress);
    this.village.clearNear(progress);
    this.streams = this.streams.map(lane => lane.filter(v => Math.abs(v.progress - progress) > 20));
  }

  /** Kinematic traffic reacts to a physical player contact without simulating a second rigid body. */
  reportContact(id: string): void {
    this.stations.reportContact(id); this.oppositeStations.reportContact(id);
    this.city.reportContact(id);
    this.cityTransit.reportContact(id);
    this.cityParking.reportContact(id);
    this.rural.reportContact(id);
    this.transit.reportContact(id);
    this.village.reportContact(id);
    this.garage.reportContact(id);
    this.streams = this.streams.map(lane => lane.map(v => v.id === id
      ? { ...v, speed: v.speed * .8, braking: true, contactYield: 1.5, cooldown: Math.max(v.cooldown ?? 0, 3) } : v));
  }

  private playerInLane(car: TrafficVehicle, lane: number, player?: TrafficPlayer): boolean {
    return !!player && Math.abs(player.offset - laneOffset(car.direction, lane)) < (car.kind === 'truck' ? 2.5 : 2.15);
  }

  /** A directional signal is a hint, not a physical obstacle or right of way.
   * Avoid choosing a conflicting gap near the signalling player. */
  private playerIntendsLane(car: TrafficVehicle, lane: number, player?: TrafficPlayer): boolean {
    return !!player && playerSignalsTowardLane(player, car.direction, lane);
  }
  private neighbors(car: TrafficVehicle, lane: number, cars: readonly TrafficVehicle[], player?: TrafficPlayer) {
    let ahead: Leader | undefined, behind: Follower | undefined, rearGap = Infinity, rearSpeed = 0;
    let rearCar: TrafficVehicle | undefined;
    const d = car.direction;
    for (const other of [...cars, ...this.stations.merging,...this.oppositeStations.merging, ...this.rural.merging, ...this.transit.motorway]) {
      if (other.id === car.id || other.direction !== d || !occupiesLane(other, lane)) continue;
      const separation = d * (other.progress - car.progress), gap = Math.abs(separation) - halfLength(car) - halfLength(other);
      if (separation >= 0) { if (!ahead || gap < ahead.gap) ahead = { gap, speed: other.speed }; }
      else if (gap < rearGap) { rearGap = gap; rearSpeed = other.speed; rearCar = other; }
    }
    if (player && this.playerInLane(car, lane, player)) {
      const separation = d * (player.progress - car.progress), gap = Math.abs(separation) - halfLength(car) - (player.halfLength??1.85);
      if (separation >= 0) { if (!ahead || gap < ahead.gap) ahead = { gap, speed: d * player.speed }; }
      else if (gap < rearGap) { rearGap = gap; rearSpeed = d * player.speed; rearCar = undefined; }
    }
    if (rearCar) {
      // Find the rear driver's existing leader before inserting the candidate.
      let currentLeader: Leader | undefined;
      for (const other of cars) {
        const gap = d * (other.progress - rearCar.progress) - halfLength(other) - halfLength(rearCar);
        if (other.id !== car.id && other.id !== rearCar.id && other.direction === d && occupiesLane(other, lane) && d * (other.progress - rearCar.progress) > 0 && (!currentLeader || gap < currentLeader.gap)) currentLeader = { gap, speed: other.speed };
      }
      behind = { profile: weatherDriver(rearCar.profile, this.weatherRisk), speed: rearCar.speed, currentLeader, newLeader: { gap: rearGap, speed: car.speed } };
    }
    return { ahead, behind, rearGap, rearSpeed };
  }

  /** Reserve both lanes before signalling. Decisions are sequential at 2 Hz so
   * conflicting changes see earlier reservations; longitudinal motion uses a
   * common snapshot, followed by a front-to-back bumper clearance guard. */
  step(player?: TrafficPlayer, weatherRisk = 0, weather?: Readonly<WeatherConditions>): void {
    this.weatherRisk = Number.isFinite(weatherRisk) ? Math.max(0, Math.min(1, weatherRisk)) : 0;
    if (player && !finitePlayer(player)) return;
    const center = player?.progress ?? this.center;
    const direction=player?.viewDirection===-1?-1:player?.viewDirection===1?1:this.direction;
    if (Math.abs(center - this.center) > TRAFFIC_BEHIND + BUFFER) {this.direction=direction;this.populate(center);}
    else if(direction!==this.direction)this.reorient(center,direction);
    this.center = center;
    const {from,to}=trafficWindow(center,this.direction,BUFFER);
    this.ticks++;
    if (player && Math.abs(player.offset) <= LANE_WIDTH * 1.5 && player.speed >= 0 && this.ticks % 60 === 0 && this.ticks >= this.nextBreakdownTick
        && !this.activeVehicles().some(v => v.breakdown || v.skid)) {
      const candidates = this.activeVehicles().filter(v => v.direction === 1 && !v.change && v.speed >= 12 && !(v.contactYield ?? 0)
        && v.progress - center >= 140 && v.progress - center <= 320);
      if (candidates.length) {
        const car = candidates[Math.floor(this.incidentRandom() * candidates.length)];
        this.startBreakdown(car.id, BREAKDOWN_MIN_STOP + this.incidentRandom() * (BREAKDOWN_MAX_STOP - BREAKDOWN_MIN_STOP));
      }
    }
    let cars = this.activeVehicles();
    this.garage.step(player?.garagePlayer,STEP,[...this.rural.vehicles,...this.village.vehicles,...cars]);
    this.village.step(player,[...this.rural.vehicles,...this.transit.vehicles],this.time,this.weatherRisk,this.garage.blocksVillageAccess);
    const rural = this.rural.step(player,cars,this.time,this.weatherRisk,center,this.village.blockedRoute,this.transit.vehicles);
    cars = cars.filter(v=>!rural.taken.has(v.id));cars.push(...rural.merged);
    if (player) {
      cars.push(...this.stations.step(player,[...cars,...this.transit.motorway],cars.length+this.rural.transferCount<MAX_TRAFFIC&&!this.oppositeStations.merging.length,this.weatherRisk));
      cars.push(...this.oppositeStations.step(player,[...cars,...this.transit.motorway],cars.length+this.rural.transferCount<MAX_TRAFFIC&&!this.stations.merging.length,this.weatherRisk));
    }
    this.city.step(player,this.time,this.weatherRisk,[...this.cityTransit.vehicles,...this.cityParking.vehicles]);
    this.cityTransit.step(player,this.time,this.weatherRisk,[...this.city.vehicles,...this.cityParking.vehicles],this.city.signals);
    this.cityParking.step(player,[...this.city.vehicles,...this.cityTransit.vehicles]);
    this.transit.step(this.time,player,[...cars,...this.rural.vehicles,...this.village.vehicles,...this.stations.vehicles,...this.oppositeStations.vehicles,...this.cityTransit.vehicles],this.weatherRisk,this.village.blockedRoute);
    const merging = [...this.stations.merging,...this.oppositeStations.merging,...this.rural.merging,...this.transit.motorway];
    // One incident at a time, ahead of the player, never while changing lanes.
    // Separate seeded stream keeps dry traffic and existing driver RNG unchanged.
    if (player && weather && this.ticks % 60 === 0 && this.ticks >= this.nextSkidTick && !cars.some(v => v.skid || v.breakdown)) {
      const chance = skidChance(weather.intensity, weather.wetness);
      if (chance > 0 && this.skidRandom() < chance) {
        const candidates = cars.map((v, i) => ({ v, i })).filter(({v}) => v.direction === 1 && v.kind !== 'truck'
          && !tunnelAt(v.progress) && !tunnelAt(v.progress+v.speed*4) && !v.change && !v.skid && !(v.contactYield ?? 0) && v.speed >= SKID_MIN_SPEED
          && v.progress - player.progress >= 30 && v.progress - player.progress <= 150);
        if (candidates.length) {
          const {v, i} = candidates[Math.floor(this.skidRandom() * candidates.length)];
          cars[i] = { ...v, skid: { elapsed: 0, side: this.skidRandom() < .5 ? -1 : 1 } };
          this.nextSkidTick = this.ticks + Math.ceil((SKID_DURATION + SKID_COOLDOWN) / STEP);
        }
      }
    }
    if (this.allowLaneChanges && this.ticks % 30 === 0) {
      for (let i = 0; i < cars.length; i++) {
        const car = cars[i];
        const blocked = cars.some(v => v.breakdown && v.direction === car.direction && v.lane === car.lane
          && car.direction * (v.progress - car.progress) > 0 && car.direction * (v.progress - car.progress) < 180);
        if (car.breakdown || car.skid || car.change || (car.cooldown ?? 0) > 0 || (car.speed < 2 && !blocked)) continue;
        const current = this.neighbors(car, car.lane, cars, player).ahead;
        let best = .12 + .35 * this.weatherRisk, target = car.lane;
        for (const candidate of [car.lane - 1, car.lane + 1]) {
          if (candidate < 0 || candidate > (car.kind === 'truck' ? 1 : 2)) continue;
          if (this.playerIntendsLane(car, candidate, player) && player && Math.abs(car.progress - player.progress) < 60) continue;
          const n = this.neighbors(car, candidate, cars, player);
          const score = laneChangeScore(weatherDriver(car.profile, this.weatherRisk), car.speed, current, n.ahead, n.behind, n.rearGap, n.rearSpeed, candidate < car.lane, this.weatherRisk);
          if (score > best) { best = score; target = candidate; }
        }
        if (target !== car.lane) cars[i] = { ...car, change: { target, elapsed: 0 } };
      }
    }
    const result: TrafficVehicle[] = [];
    for (const d of [1, -1] as const) {
      const previous = cars.filter(v => v.direction === d).sort((a,b) => d * (b.progress - a.progress));
      const moved: { before: TrafficVehicle; after: TrafficVehicle }[] = [];
      for (const car of previous) {
        const lanes = car.change ? [car.lane, car.change.target] : [car.lane];
        // The most restrictive lane controls longitudinal acceleration throughout the change.
        const limit = Math.min(motorwayLimit(car.progress,d)??Infinity,motorwayLimit(car.progress+d*Math.max(60,car.speed*4),d)??Infinity);
        const profile = weatherDriver({...car.profile,desiredSpeed:Math.min(car.profile.desiredSpeed,limit/3.6)}, this.weatherRisk*tunnelWetnessFactor(car.progress,car.offset));
        let acceleration = profile.acceleration;
        for (const lane of lanes) {
          let leader: Leader | undefined;
          for (const other of [...previous, ...merging.filter(v=>v.direction===d)]) {
            if (other.id === car.id || !occupiesLane(other, lane)) continue;
            const separation = d * (other.progress - car.progress);
            if (separation < 0) continue;
            const gap = separation - halfLength(car) - halfLength(other);
            if (!leader || gap < leader.gap) leader = { gap, speed: other.speed };
          }
          if (player && this.playerInLane(car, lane, player)) {
            const separation = d * (player.progress - car.progress);
            const gap = separation - halfLength(car) - (player.halfLength??1.85);
            if (separation > 0 && (!leader || gap < leader.gap)) leader = { gap, speed: d * player.speed };
          }
          acceleration = Math.min(acceleration, driverAcceleration(profile, car.speed, leader));
        }
        const contactYield = Math.max(0, (car.contactYield ?? 0) - STEP);
        if (contactYield > 0) acceleration = Math.min(acceleration, -1.5);
        let skid = car.skid ? { ...car.skid, elapsed: car.skid.elapsed + STEP } : undefined;
        if (skid) acceleration = Math.min(acceleration, -skidMotion(skid).deceleration);
        if (car.breakdown) acceleration = Math.min(acceleration, -Math.min(BREAKDOWN_DECELERATION, profile.emergencyBraking));
        const motion = advanceDriver(car.speed, acceleration);
        let distance = motion.distance, speed = motion.speed;
        for (const { before, after } of moved) {
          if (!lanes.some(lane => occupiesLane(before, lane))) continue;
          const available = Math.max(0, d * (after.progress - car.progress) - halfLength(before) - halfLength(car) - profile.minimumGap);
          if (distance > available) { distance = available; speed = Math.min(speed, after.speed, distance / STEP); }
        }
        for (const other of merging) {
          if (d!==1 || !lanes.includes(0) || other.progress<car.progress) continue;
          const available=Math.max(0,other.progress-car.progress-halfLength(other)-halfLength(car)-profile.minimumGap);
          if(distance>available) { distance=available; speed=Math.min(speed,other.speed,distance/STEP); }
        }
        const actualAcceleration = (speed - car.speed) / STEP;
        let lane = car.lane, offset = car.offset, change = car.change, lateralSpeed = 0;
        let cooldown = Math.max(0, (car.cooldown ?? 0) - STEP), indicator: -1 | 1 | undefined;
        let indicatorOn = false;
        if (change) {
          change = { ...change, elapsed: change.elapsed + STEP };
          const motion = laneChangeMotion(change.elapsed);
          offset = laneOffset(d, lane) + (laneOffset(d, change.target) - laneOffset(d, lane)) * motion.fraction;
          lateralSpeed = laneChangeVelocity(d, lane, change.target, change.elapsed);
          indicator = change.target > lane ? -1 : 1;
          indicatorOn = Math.floor(change.elapsed * 2) % 2 === 0;
          if (change.elapsed >= INDICATOR_LEAD + LANE_CHANGE_DURATION) {
            lane = change.target; offset = laneOffset(d, lane); change = undefined; cooldown = LANE_CHANGE_COOLDOWN; indicator = undefined; indicatorOn = false; lateralSpeed = 0;
          }
        }
        if (skid) {
          const slide = skidMotion(skid);
          offset = laneOffset(d, lane) + slide.offset;
          lateralSpeed = slide.lateralSpeed;
          if (skid.elapsed >= SKID_DURATION) { skid = undefined; cooldown = Math.max(cooldown, LANE_CHANGE_COOLDOWN); }
        }
        const breakdown = car.breakdown ? advanceBreakdown(car.breakdown, speed, STEP) : undefined;
        if (car.breakdown && !breakdown) cooldown = Math.max(cooldown, LANE_CHANGE_COOLDOWN);
        const hazardTime = skid?.elapsed ?? breakdown?.elapsed;
        const hazardOn = hazardTime !== undefined && Math.floor(hazardTime * 2) % 2 === 0;
        const after = { ...car, lane, offset, change, cooldown, contactYield, lateralSpeed, indicator, indicatorOn, skid, breakdown, hazardOn, progress: car.progress + d * distance, speed,
          acceleration: actualAcceleration, braking: actualAcceleration < -.6 || contactYield > 0 || !!breakdown };
        moved.push({ before: car, after }); result.push(after);
      }
    }
    const retained = result.filter(v => v.progress >= from && v.progress <= to);
    // Lane changes redistribute the population; enforce a GLOBAL cap, and count
    // reservations when spawning so no new vehicle is inserted into a manoeuvre.
    for (let i = 0; i < LANES.length; i++) {
      const lane = LANES[i];
      for (const edge of [from, to]) {
        if (retained.length >= MAX_TRAFFIC - this.rural.transferCount - (merging.length ? 1 : 0)) break;
        const occupants = [...retained,...this.transit.motorway].filter(v => v.direction === lane.direction && occupiesLane(v, lane.lane));
        if (occupants.length < MAX_PER_LANE && occupants.every(v => Math.abs(v.progress - edge) >= lane.spacing)) retained.push(this.makeVehicle(i, edge));
      }
    }
    this.streams = LANES.map(lane => retained.filter(v => v.direction === lane.direction && v.lane === lane.lane));
  }

  /** Snapshot of visible vehicles. Sampling a remote coordinate never spawns cars. */
  sample(playerProgress: number): TrafficVehicle[] {
    if (!Number.isFinite(playerProgress)) return [];
    const {from,to}=trafficWindow(playerProgress,this.direction);
    return this.streams.flatMap(lane => lane.filter(v => v.progress >= from && v.progress <= to));
  }
}

/** Match the road strip's offset convention and the player's floating origin. */
export function trafficPose(vehicle: TrafficVehicle, origin: number): { x: number; y: number; z: number; yaw: number } {
  const slope = roadSlope(vehicle.progress);
  return {
    x: roadCenter(vehicle.progress) + vehicle.offset * Math.hypot(1, slope),
    y: vehicle.groundY ?? 0,
    z: origin - vehicle.progress,
    yaw: vehicle.poseYaw ?? (-Math.atan(slope + (vehicle.skid ? 0 : (vehicle.lateralSpeed ?? 0)) / (vehicle.direction * Math.max(vehicle.speed, 8))) + (vehicle.direction === -1 ? Math.PI : 0) + (vehicle.skid ? skidMotion(vehicle.skid).yaw : 0)),
  };
}
