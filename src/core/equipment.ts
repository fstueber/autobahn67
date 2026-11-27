/** Independent, session-local vehicle equipment. Blink timing follows simulation time,
 * not wall-clock time, so it is deterministic and stops while paused. */
export type Signal = 'off' | 'left' | 'right' | 'hazard';
export type Beam = 'off' | 'low' | 'high';
export type EquipmentAction = 'left' | 'right' | 'hazard' | 'low' | 'high';
export interface EquipmentState { signal: Signal; beam: Beam; leftOn: boolean; rightOn: boolean }
export const BLINK_PERIOD = 1;
export class VehicleEquipment {
  private signal: Signal = 'off';
  private beam: Beam = 'off';
  private phase = 0;
  private startOffset = 0;
  private moved = false;
  private steered = false;
  get state(): EquipmentState {
    const lit = this.phase < BLINK_PERIOD / 2;
    return { signal: this.signal, beam: this.beam,
      leftOn: lit && (this.signal === 'left' || this.signal === 'hazard'),
      rightOn: lit && (this.signal === 'right' || this.signal === 'hazard') };
  }
  toggle(action: EquipmentAction, offset: number): void {
    if (action === 'low' || action === 'high') {
      this.beam = this.beam === action ? (action === 'high' ? 'low' : 'off') : action;
      return;
    }
    this.signal = this.signal === action ? 'off' : action;
    this.phase = 0; this.startOffset = offset; this.moved = false; this.steered = false;
  }
  /** Reset only the manoeuvre baseline on teleport; keep user-selected equipment. */
  rebase(offset: number): void { this.startOffset = offset; this.moved = false; this.steered = false; }
  /** Return true on a new half-cycle for the audible relay. Cancel a directional
   * signal after meaningful lateral movement and steering returning to centre.
   * Hazards never cancel automatically. Reverse/standstill do not count as a turn. */
  step(dt: number, offset: number, steer: number, forward: boolean): boolean {
    if (!Number.isFinite(dt) || dt <= 0 || this.signal === 'off') return false;
    if (forward && (this.signal === 'left' || this.signal === 'right')) {
      const direction = this.signal === 'left' ? -1 : 1;
      if (steer * direction > .12) this.steered = true;
      if (this.steered && Number.isFinite(offset) && (offset - this.startOffset) * direction >= 2) this.moved = true;
      if (this.moved && Math.abs(steer) < .07) { this.signal = 'off'; this.phase = 0; return false; }
    }
    const before = Math.floor(this.phase * 2);
    const next = this.phase + dt;
    this.phase = next % BLINK_PERIOD;
    return Math.floor(next * 2) !== before;
  }
}
