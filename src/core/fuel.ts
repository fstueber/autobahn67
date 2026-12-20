import { clamp } from './driving.ts';

/** Petrol tank calibration, in litres. Start with a partial tank to introduce fuel management. */
export const TANK_CAPACITY = 50;
export const STARTING_FUEL = 12;
export const LOW_FUEL = 5;
export const ASSISTANCE_FUEL = 5;
const IDLE_FLOW = 0.7; // L/h at warm idle
const PETROL_ENERGY = 8.9; // kWh/L, approximate lower heating value
const EFFICIENCY = 0.27; // nominal tank-to-wheel efficiency, including drivetrain losses
const RANGE_DISTANCE = 10000; // metres, exponential history distance
const BASE_CONSUMPTION = 8; // L/100 km prior for a new journey
const MIN_ESTIMATED_CONSUMPTION = 3; // avoid unbounded range after extended downhill/coasting

export interface FuelSample {
  /** Planar speed in m/s; force is the total requested force of both driven wheels in N. */
  speed: number;
  wheelForce: number;
  rpm: number;
  throttle: number;
}
export interface FuelTelemetry {
  litres: number;
  capacity: number;
  fraction: number;
  low: boolean;
  empty: boolean;
  /** Actual delivered fuel flow in L/h during the most recent simulation tick. */
  flow: number;
  average: number;
  rangeKm: number;
}
const positive = (value: number): number => Number.isFinite(value) ? Math.max(0, value) : 0;

/** Estimate fuel flow from delivered drivetrain power, idle losses and engine load.
 * Overrun fuel cut is approximated when a moving car is in gear with a closed throttle.
 * This is a gameplay model, not a fuel map for a specific engine.
 */
export function fuelFlow(sample: FuelSample): number {
  const speed = positive(sample.speed), rpm = clamp(positive(sample.rpm), 0, 6600);
  const throttle = clamp(positive(sample.throttle), 0, 1);
  if (rpm === 0 || (throttle === 0 && rpm > 1500 && speed > 5)) return 0;
  const powerKw = Math.min(125, positive(sample.wheelForce) * speed / 1000);
  return IDLE_FLOW + Math.max(0, rpm - 850) * 0.00008 + throttle * 1.2 + powerKw / (PETROL_ENERGY * EFFICIENCY);
}

/** Pure simulation state. Fuel is consumed only by fixed simulation ticks, not by UI time.
 * The distance-weighted history includes idle fuel, survives recovery and is seeded with a
 * plausible initial consumption so range is meaningful even before the first kilometre.
 */
export class FuelTank {
  private remaining: number;
  private recentMetres = 5000;
  private recentLitres = BASE_CONSUMPTION * this.recentMetres / 100000;
  private lastFlow = 0;

  readonly capacity: number;
  constructor(initialLitres = STARTING_FUEL, capacity = TANK_CAPACITY) {
    this.capacity = capacity;
    this.remaining = clamp(Number.isFinite(initialLitres) ? initialLitres : STARTING_FUEL, 0, this.capacity);
  }
  get empty(): boolean { return this.remaining === 0; }

  /** Consume fuel before physics and return the proportion of requested power available.
   * The last partial tick cannot deliver more energy than its remaining fuel permits.
   */
  burn(sample: FuelSample, dt: number): number {
    if (this.empty) { this.lastFlow = 0; return 0; }
    if (!Number.isFinite(dt) || dt <= 0) return 1;
    const requested = fuelFlow(sample) * dt / 3600;
    if (requested === 0) { this.lastFlow = 0; return 1; }
    const used = Math.min(this.remaining, requested);
    this.remaining -= used;
    this.recentLitres += used;
    this.lastFlow = used * 3600 / dt;
    return used / requested;
  }

  /** Observe actual movement only (no recovery teleports or floating-origin shifts). */
  recordDistance(metres: number): void {
    const distance = positive(metres);
    // Weight old observations down with travelled distance, not real time.
    const decay = Math.exp(-distance / RANGE_DISTANCE);
    this.recentMetres = this.recentMetres * decay + distance;
    this.recentLitres *= decay;
  }

  /** Clear the instantaneous display on a recovery, preserving tank and history. */
  clearFlow(): void { this.lastFlow = 0; }

  /** Add fuel up to tank capacity. The caller decides when refuelling is permitted. */
  refuel(litres: number): number {
    const added = Math.min(this.capacity - this.remaining, positive(litres));
    this.remaining += added;
    this.clearFlow();
    return added;
  }

  get telemetry(): FuelTelemetry {
    const average = Math.max(MIN_ESTIMATED_CONSUMPTION, this.recentLitres / Math.max(1, this.recentMetres) * 100000);
    return { litres: this.remaining, capacity: this.capacity, fraction: this.remaining / this.capacity,
      low: this.remaining <= LOW_FUEL, empty: this.empty, flow: this.lastFlow, average,
      rangeKm: this.remaining / average * 100 };
  }
}
