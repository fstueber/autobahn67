import { dragSteering } from '../core/mobile.ts';
import type { Sensitivity } from '../core/mobile.ts';
import { TiltInput } from './tilt.ts';
import type { Controls } from '../core/driving.ts';

/** Independent pointer ownership allows two thumbs to steer and accelerate simultaneously. */
export class DrivingInput {
  private keys = new Set<string>();
  private gas = new Set<number>();
  private brakes = new Set<number>();
  private steeringPointer: number | null = null;
  private startX = 0;
  private steering = 0;
  private steerSurface: HTMLElement;
  readonly tilt = new TiltInput();
  sensitivity: Sensitivity = 'normal';
  enabled = false;
  private readonly captures = new Map<number, HTMLElement>();
  private capture(el: HTMLElement, id: number): void {
    // Pointer capture may be unavailable for synthetic events or interrupted gestures.
    try { el.setPointerCapture(id); this.captures.set(id, el); } catch { /* Window-level release remains available. */ }
  }
  constructor(wheel: HTMLElement, gas: HTMLElement, brake: HTMLElement) {
    this.steerSurface = wheel;
    this.bindPedal(gas, this.gas); this.bindPedal(brake, this.brakes);
    wheel.addEventListener('pointerdown', e => {
      if (!this.enabled || this.steeringPointer !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); this.steeringPointer = e.pointerId; this.startX = e.clientX; this.steering = 0;
      this.capture(wheel, e.pointerId); wheel.classList.add('held');
    });
    wheel.addEventListener('pointermove', e => {
      if (this.steeringPointer !== e.pointerId) return;
      this.steering = dragSteering(e.clientX - this.startX, wheel.clientWidth, this.sensitivity);
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId !== this.steeringPointer) return;
      this.captures.delete(e.pointerId);
      this.steeringPointer = null; this.steering = 0; wheel.classList.remove('held');
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) wheel.addEventListener(type, release);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    const drivingKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'];
    window.addEventListener('keydown', e => {
      if (!this.enabled || !drivingKeys.includes(e.code) || (e.target instanceof HTMLButtonElement && e.code === 'Space')) return;
      e.preventDefault(); this.keys.add(e.code);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
  }
  private bindPedal(el: HTMLElement, active: Set<number>): void {
    el.addEventListener('pointerdown', e => {
      if (!this.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); active.add(e.pointerId); this.capture(el, e.pointerId); el.classList.add('held');
    });
    const release = (e: PointerEvent) => { if (active.delete(e.pointerId)) this.captures.delete(e.pointerId); el.classList.toggle('held', active.size > 0); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, release);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }
  /** Raw accelerator state, including when the service brake takes priority. */
  get acceleratorPressed(): boolean {
    return this.enabled && (this.gas.size > 0 || this.keys.has('ArrowUp') || this.keys.has('KeyW'));
  }
  read(): Controls {
    if (!this.enabled) return { steer: 0, throttle: 0, brake: 0 };
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const brake = Number(this.brakes.size > 0 || this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.keys.has('Space'));
    return { steer: this.steeringPointer !== null ? this.steering : left || right ? Number(right) - Number(left) : this.tilt.read(this.sensitivity),
      throttle: brake ? 0 : Number(this.acceleratorPressed), brake };
  }
  clear(): void {
    this.keys.clear(); this.gas.clear(); this.brakes.clear(); this.steeringPointer = null; this.steering = 0;
    for (const [id, el] of this.captures) {
      try { if (el.hasPointerCapture(id)) el.releasePointerCapture(id); } catch { /* Already released. */ }
    }
    this.captures.clear();
    this.steerSurface.classList.remove('held'); document.querySelectorAll('.pedal.held').forEach(el => el.classList.remove('held'));
  }
}
