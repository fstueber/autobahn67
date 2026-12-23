/** Session-local arcade damage and coolant model. Units: percent, °C, m/s, seconds. */
export const AMBIENT_TEMPERATURE = 20;
export const NORMAL_TEMPERATURE = 85;
export const HOT_TEMPERATURE = 110;
export const CRITICAL_TEMPERATURE = 125;
export const EMERGENCY_CONDITION = 75;
export const WORKSHOP_REPAIR_RATE = 12.5; // condition percentage points per second
export const WORKSHOP_COOL_RATE = 10; // °C per second
export interface ConditionTelemetry {
  health: number;
  temperature: number;
  damaged: boolean;
  hot: boolean;
  disabled: boolean;
  powerFactor: number;
  gripFactor: number;
  repairAvailable: boolean;
}
export interface ThermalSample { running: boolean; speed: number; rpm: number; throttle: number }
const bound = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const positive = (n: number) => Number.isFinite(n) ? Math.max(0, n) : 0;

/** Damage is estimated from the change in planar velocity across a physical
 * contact step, not from the vehicle's absolute speed. A gentle scrape costs
 * little or nothing; stationary contacts do not drain condition each tick.
 */
export function impactDamage(deltaV: number): number {
  return Math.min(45, Math.max(0, (positive(deltaV) - 1) * 1.35));
}

/** A compact gameplay model, not a mechanical failure or thermodynamics simulator. */
export class VehicleCondition {
  private health = 100;
  private temperature = NORMAL_TEMPERATURE;
  private thermalShutdown = false;

  restore(health:number,temperature:number):void{
    this.health=bound(health,0,100);this.temperature=bound(temperature,AMBIENT_TEMPERATURE,150);
    this.thermalShutdown=this.temperature>=CRITICAL_TEMPERATURE;
  }
  impact(deltaV: number): number {
    const damage = Math.min(this.health, impactDamage(deltaV));
    this.health -= damage;
    return damage;
  }

  /** Exponential approach to a load-dependent equilibrium. Airflow improves
   * cooling; damage degrades cooling efficiency. Only simulation time counts.
   */
  step(sample: ThermalSample, dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const speed = positive(sample.speed), load = bound(positive(sample.throttle), 0, 1);
    const rpm = bound(positive(sample.rpm) / 6600, 0, 1);
    const airflow = bound(speed / 30, 0, 1);
    const wear = 1 - this.health / 100;
    const target = sample.running && !this.disabled
      ? 86 + 17 * load + 8 * rpm + 46 * wear * (.4 + .6 * load) - 13 * airflow
      : AMBIENT_TEMPERATURE;
    const tau = sample.running && !this.disabled ? 75 - 20 * airflow : 160 - 60 * airflow;
    this.temperature = bound(target + (this.temperature - target) * Math.exp(-dt / tau), AMBIENT_TEMPERATURE, 150);
    // A critical thermal shutdown is latched until roadside assistance, avoiding
    // unexpected automatic engine restart after cooling down.
    if (this.temperature >= CRITICAL_TEMPERATURE) this.thermalShutdown = true;
  }

  get disabled(): boolean { return this.health <= 0 || this.thermalShutdown; }

  /** Emergency assistance is intentionally not a full workshop repair. Never
   * decrease existing health or increase temperature; the caller enforces stop.
   */
  repair(): boolean {
    if (!this.telemetry.repairAvailable) return false;
    this.health = Math.max(this.health, EMERGENCY_CONDITION);
    this.temperature = Math.min(this.temperature, NORMAL_TEMPERATURE);
    this.thermalShutdown = false;
    return true;
  }

  /** Workshop work is incremental and never heats the engine or reduces health.
   * Clear the thermal latch only when all work is finished. Engine operation
   * is deliberately not changed here; the caller enforces service interlocks. */
  workshopStep(dt: number): boolean {
    if (!Number.isFinite(dt) || dt <= 0) return false;
    const elapsed = Math.min(dt, .1);
    this.health = Math.min(100, this.health + WORKSHOP_REPAIR_RATE * elapsed);
    this.temperature = Math.max(Math.min(this.temperature, NORMAL_TEMPERATURE), this.temperature - WORKSHOP_COOL_RATE * elapsed);
    if (this.health >= 100 - 1e-7) this.health = 100;
    if (this.temperature > NORMAL_TEMPERATURE && this.temperature <= NORMAL_TEMPERATURE + 1e-7) this.temperature = NORMAL_TEMPERATURE;
    if (this.health === 100 && this.temperature <= NORMAL_TEMPERATURE) this.thermalShutdown = false;
    return true;
  }

  get telemetry(): ConditionTelemetry {
    const hot = this.temperature >= HOT_TEMPERATURE;
    const thermalFactor = hot ? bound(1 - (this.temperature - HOT_TEMPERATURE) / 25, .4, 1) : 1;
    return { health: this.health, temperature: this.temperature, damaged: this.health < 75,
      hot, disabled: this.disabled,
      powerFactor: this.disabled ? 0 : (.35 + .65 * this.health / 100) * thermalFactor,
      gripFactor: .75 + .25 * this.health / 100,
      repairAvailable: this.health < EMERGENCY_CONDITION || hot || this.thermalShutdown };
  }
}
