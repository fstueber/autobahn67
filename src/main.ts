import { dialAngle, toggleCockpitBank } from './core/cockpit.ts';
import type { CockpitBank } from './core/cockpit.ts';
import { CruiseControl } from './core/cruise.ts';
import type { CruiseAction } from './core/cruise.ts';
import { cruiseLeader } from './traffic/cruise-leader.ts';
import { VehicleEquipment } from './core/equipment.ts';
import type { EquipmentAction } from './core/equipment.ts';
import { roadOffset, roadSlope, STEP } from './core/driving.ts';
import { parseSettings } from './core/mobile.ts';
import type { Quality, Sensitivity } from './core/mobile.ts';
import type { MirrorQuality } from './core/mirrors.ts';
import { Car, initializePhysics } from './physics/car.ts';
import { DrivingScene } from './rendering/scene.ts';
import { Traffic, trafficPose } from './traffic/traffic.ts';
import { DrivingAudio } from './audio/driving-audio.ts';
import { parseAudioSettings } from './core/audio.ts';
import type { AudioSettings } from './core/audio.ts';
import { DrivingInput } from './input/controls.ts';
import { FullscreenControl } from './input/fullscreen.ts';
import { screenAngle } from './input/tilt.ts';
import type { OperationResult, Selector } from './core/operation.ts';
import type { Telemetry } from './core/driving.ts';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing UI element: ${id}`);
  return result as T;
}
const overlay = element('overlay'), start = element<HTMLButtonElement>('start');
const title = element('menu-title'), menuText = element('menu-text');
const assistance = element<HTMLButtonElement>('assistance'), repair = element<HTMLButtonElement>('repair');
const conditionHealth = element('condition-health'), conditionTemperature = element('condition-temperature'), conditionLamp = element('condition-lamp');
const fuelGauge = element('fuel-gauge'), fuelFill = element('fuel-fill'), fuelStatus = element('fuel-status');
const fuelLitres = element('fuel-litres'), fuelRange = element('fuel-range'), fuelAverage = element('fuel-average');
const fuelConsole = fuelGauge.parentElement!;
const speed = element('speed'), rpm = element('rpm'), gear = element('gear'), distance = element('distance');
const ignition = element<HTMLButtonElement>('ignition'), parkingBrake = element<HTMLButtonElement>('parking-brake');
const selectors = [...document.querySelectorAll<HTMLButtonElement>('[data-selector]')];
let operationNotice = '', operationNoticeUntil = 0;
const warning = element('warning'), fps = element('performance'), tiltNotice = element('tilt-notice');
const rpmNeedle = document.getElementById('rpm-needle')!, speedNeedle = document.getElementById('speed-needle')!;
const wheelArt = document.getElementById('wheel-art')!;
const input = new DrivingInput(element('wheel'), element('gas'), element('brake'));
const settingsKey = 'autobahn-unlimited.mobile.v1';
let stored: string | null = null;
try { stored = localStorage.getItem(settingsKey); } catch { /* Private/storage-blocked browsers still work. */ }
const settings = parseSettings(stored);
const audioKey = 'autobahn-unlimited.audio.v1';
let storedAudio: string | null = null;
try { storedAudio = localStorage.getItem(audioKey); } catch { /* Storage is optional. */ }
const audioSettings = parseAudioSettings(storedAudio);
const audio = new DrivingAudio(audioSettings);
function saveAudio(): void { try { localStorage.setItem(audioKey, JSON.stringify(audioSettings)); } catch { /* Session settings still work. */ } }
function saveSettings(): void { try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch { /* Session settings still work. */ } }
function text(el: HTMLElement, value: string): void { if (el.textContent !== value) el.textContent = value; }
function updateHUD(t: Telemetry, collision = false): void {
  text(speed, String(Math.round(t.speed))); text(rpm, (t.rpm / 1000).toFixed(1));
  text(gear, t.operation.selector === 'D' ? `D${t.gear}` : t.operation.selector);
  for (const button of selectors) button.setAttribute('aria-pressed', String(button.dataset.selector === t.operation.selector));
  text(ignition, t.operation.running ? 'STOP' : 'START');
  ignition.setAttribute('aria-label', t.operation.running ? 'Stop engine' : 'Start engine');
  ignition.setAttribute('aria-pressed', String(t.operation.running));
  parkingBrake.setAttribute('aria-pressed', String(t.operation.parkingBrake)); text(distance, (t.distance / 1000).toFixed(1));
  rpmNeedle.style.transform = `rotate(${dialAngle(t.rpm, 6600)}deg)`;
  speedNeedle.style.transform = `rotate(${dialAngle(t.speed, 190)}deg)`;
  const fuel = t.fuel;
  text(fuelLitres, fuel.litres.toFixed(1)); text(fuelRange, String(Math.floor(fuel.rangeKm))); text(fuelAverage, fuel.average.toFixed(1));
  text(fuelStatus, fuel.empty ? 'EMPTY' : fuel.low ? 'LOW FUEL' : 'FUEL');
  fuelConsole.classList.toggle('low-fuel', fuel.low); fuelConsole.classList.toggle('empty-fuel', fuel.empty);
  fuelFill.style.width = `${fuel.fraction * 100}%`;
  fuelGauge.setAttribute('aria-valuenow', String(fuel.litres));
  fuelGauge.setAttribute('aria-valuetext', `${fuel.litres.toFixed(1)} of ${fuel.capacity} litres${fuel.low ? ', low fuel' : ''}`);
  const condition = t.condition;
  text(conditionHealth, `${Math.round(condition.health)}%`);
  text(conditionTemperature, `${Math.round(condition.temperature)}°C`);
  const conditionStatus = condition.disabled ? 'STOP' : condition.hot ? 'HOT' : condition.damaged ? 'SERVICE' : 'OK';
  text(conditionLamp, conditionStatus);
  conditionLamp.setAttribute('aria-label', `Vehicle condition: ${conditionStatus}`);
  conditionLamp.classList.toggle('caution', condition.hot || condition.damaged);
  conditionLamp.classList.toggle('critical', condition.disabled);
  const notice = performance.now() < operationNoticeUntil ? operationNotice : '';
  const message = collision ? 'CONTACT · Ease off and continue carefully' : fuel.empty ? 'OUT OF FUEL · Brake to a stop for assistance' : condition.disabled ? 'ENGINE STOPPED · Brake to a stop for assistance' : condition.hot ? 'ENGINE HOT · Ease off the accelerator' : notice || (t.offroad ? 'OFF ROAD · Slow down or return to the road' : '');
  warning.hidden = !message; text(warning, message);
}
function updateWheel(t: Telemetry): void { wheelArt.style.transform = `rotate(${t.steer * 115}deg)`; }

async function boot(): Promise<void> {
  await initializePhysics();
  const car = new Car(), traffic = new Traffic(), scene = new DrivingScene(element('view'), traffic);
  const equipment = new VehicleEquipment(), cruise = new CruiseControl();
  const cruiseStatus = element('cruise-status'), cruiseMode = element('cruise-mode');
  const cruiseButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-cruise]')];
  // Reject assistance if the chassis points away from the local road heading.
  const aligned = () => {
    const q = car.body.rotation(), slope = roadSlope(car.progress);
    const forwardX = -2 * (q.x * q.z + q.w * q.y), forwardZ = -(1 - 2 * (q.x * q.x + q.y * q.y));
    return (forwardX * slope - forwardZ) / Math.hypot(1, slope) > .8 && -car.body.linvel().z >= -.5;
  };
  let displayedCruise = '';
  const updateCruise = () => {
    const s = cruise.state, mode = s.mode === 'adaptive' ? 'ACC' : s.mode === 'limiter' ? 'LIM' : 'CC';
    const key = `${mode}/${s.target}/${s.active}/${s.holding}/${s.following}/${s.override}`;
    if (key === displayedCruise) return;
    displayedCruise = key;
    text(cruiseMode, mode);
    text(cruiseStatus, `${mode} ${s.target ?? '—'}${s.holding ? ' HOLD' : s.override ? ' GAS' : s.following ? ' GAP' : ''}`);
    cruiseStatus.classList.toggle('active', s.active);
    cruiseStatus.setAttribute('aria-label', `${s.mode}: ${s.active ? 'active' : 'standby'}, ${s.target === null ? 'no target' : s.target + ' kilometres per hour'}${s.holding ? ', holding' : ''}`);
    element('cruise-set').setAttribute('aria-pressed', String(s.active));
  };
  const cancelCruise = () => { cruise.cancel(); updateCruise(); };
  const equipmentButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-equipment]')];
  const leftLamp = element('signal-left-lamp'), rightLamp = element('signal-right-lamp'), beamLamp = element('beam-lamp');
  const equipmentStatus = element('equipment-status');
  const offset = () => roadOffset(car.body.translation().x, car.progress);
  let displayedEquipment = '';
  const updateEquipment = () => {
    const state = equipment.state;
    const key = `${state.signal}/${state.beam}/${state.leftOn}/${state.rightOn}`;
    if (key === displayedEquipment) return;
    displayedEquipment = key;
    for (const button of equipmentButtons) button.setAttribute('aria-pressed', String(button.dataset.equipment === state.signal || button.dataset.equipment === state.beam));
    leftLamp.classList.toggle('lit', state.leftOn); rightLamp.classList.toggle('lit', state.rightOn);
    beamLamp.classList.toggle('lit', state.beam === 'low'); beamLamp.classList.toggle('high', state.beam === 'high');
    const label = `Indicators: ${state.signal}; headlights: ${state.beam}`;
    if (equipmentStatus.getAttribute('aria-label') !== label) equipmentStatus.setAttribute('aria-label', label);
    scene.setHeadlights(state.beam);
  };
  let paused = true, started = false, graphicsLost = false, last: number | undefined, accumulator = 0, hudTime = 0;
  let operationEpoch = 0; // invalidate pending selector gestures across interruptions
  const sensitivity = element<HTMLSelectElement>('sensitivity'), quality = element<HTMLSelectElement>('quality');
  const mirrorQuality = element<HTMLSelectElement>('mirror-quality');
  const showFps = element<HTMLInputElement>('show-fps');
  const mute = element<HTMLInputElement>('audio-muted');
  const audioStatus = element('audio-status');
  const updateAudioStatus = () => text(audioStatus, audioSettings.muted ? 'Sound muted.' : audio.state === 'unavailable' ? 'Sound unavailable in this browser. You can still drive.' : 'Sound starts when you start or resume driving.');
  mute.checked = audioSettings.muted;
  mute.addEventListener('change', () => { audioSettings.muted = mute.checked; audio.setSettings(audioSettings); saveAudio(); updateAudioStatus(); });
  for (const name of ['master', 'engine', 'traffic', 'effects'] as const satisfies readonly (keyof AudioSettings)[]) {
    const slider = element<HTMLInputElement>(`audio-${name}`), output = element(`audio-${name}-value`);
    slider.value = String(Math.round(audioSettings[name] * 100)); text(output, `${slider.value}%`);
    slider.addEventListener('input', () => { audioSettings[name] = Number(slider.value) / 100; text(output, `${slider.value}%`); audio.setSettings(audioSettings); saveAudio(); });
  }
  updateAudioStatus();
  const touch = element<HTMLButtonElement>('touch-mode'), tilt = element<HTMLButtonElement>('tilt-mode');
  const calibrate = element<HTMLButtonElement>('calibrate'), tiltStatus = element('tilt-status');
  const hint = element('steer-hint');
  let tiltPending = false, tiltMessage = '';
  const updateTiltUI = () => {
    const active = input.tilt.active, ready = input.tilt.ready;
    touch.setAttribute('aria-pressed', String(!active)); tilt.setAttribute('aria-pressed', String(active));
    tilt.disabled = tiltPending; calibrate.disabled = !ready;
    text(hint, active ? '‹ TILT / STEER ›' : '‹ STEER ›');
    tiltNotice.hidden = paused || !active || ready;
    text(tiltStatus, tiltPending ? 'Requesting motion access…' : tiltMessage || (active ? ready ? 'Tilt ready. Hold the phone comfortably and centre before driving.' : 'Waiting for motion data. Hold the phone upright; touch steering remains available.' : 'Touch steering works on all supported devices.'));
  };
  touch.addEventListener('click', () => { input.tilt.disable(); tiltMessage = ''; input.clear(); updateTiltUI(); });
  tilt.addEventListener('click', async () => {
    if (tiltPending || input.tilt.active) return;
    tiltPending = true; tiltMessage = ''; updateTiltUI();
    const result = await input.tilt.enable();
    tiltPending = false; tiltMessage = result ?? ''; updateTiltUI();
  });
  calibrate.addEventListener('click', () => { if (input.tilt.calibrate()) tiltMessage = 'Tilt centred.'; updateTiltUI(); });
  new FullscreenControl(element('game'), element<HTMLButtonElement>('fullscreen'), element('fullscreen-status'));
  const updatePerformance = () => {
    fps.hidden = !settings.showFps;
    const measured = scene.performance.fps;
    text(fps, `${measured === null ? '—' : Math.round(measured)} FPS · ${Math.round(scene.performance.scale * 100)}% scale · ${scene.trafficCount} vehicles`);
  };
  sensitivity.value = settings.sensitivity; input.sensitivity = settings.sensitivity;
  quality.value = settings.quality; scene.setQuality(settings.quality);
  mirrorQuality.value = settings.mirrorQuality; scene.setMirrorQuality(settings.mirrorQuality);
  showFps.checked = settings.showFps;
  sensitivity.addEventListener('change', () => { settings.sensitivity = sensitivity.value as Sensitivity; input.sensitivity = settings.sensitivity; saveSettings(); });
  quality.addEventListener('change', () => { settings.quality = quality.value as Quality; scene.setQuality(settings.quality); if (!graphicsLost) scene.render(car); updatePerformance(); saveSettings(); });
  mirrorQuality.addEventListener('change', () => { settings.mirrorQuality = mirrorQuality.value as MirrorQuality; scene.setMirrorQuality(settings.mirrorQuality); if (!graphicsLost) scene.render(car); saveSettings(); });
  showFps.addEventListener('change', () => { settings.showFps = showFps.checked; updatePerformance(); saveSettings(); });
  // Only offer emergency fuel after the car has come to rest. Do not stop a moving
  // vehicle automatically: the driver can still steer, coast and brake with an empty tank.
  const stopped = () => car.telemetry.speed < 1;
  const stranded = () => stopped() && (car.telemetry.fuel.empty || car.telemetry.condition.disabled);
  const updateAssistance = () => {
    const available = paused && stopped() && !graphicsLost;
    assistance.hidden = !(available && car.telemetry.fuel.empty);
    repair.hidden = !(available && car.telemetry.condition.repairAvailable);
    start.disabled = graphicsLost || stranded();
  };
  const pause = (reason = 'Your car is waiting. Resume whenever you are ready.') => {
    if (!started || paused) return;
    paused = true; cancelCruise(); operationEpoch++; audio.pause(); updateAudioStatus(); input.enabled = false; input.clear(); input.tilt.invalidate(); accumulator = 0; last = undefined;
    scene.performance.reset(); updateHUD(car.telemetry, car.collisionTime > 0); updatePerformance(); updateTiltUI();
    title.textContent = 'Pit stop.'; menuText.textContent = reason;
    start.textContent = 'Resume drive'; overlay.hidden = false; overlay.scrollTop = 0;
    if (stranded()) { title.textContent = 'Roadside assistance.'; menuText.textContent = 'Your car is stopped. Request fuel or an emergency repair as needed, then resume.'; }
    updateAssistance();
    if (!document.hidden && document.hasFocus()) (assistance.hidden ? (repair.hidden ? start : repair) : assistance).focus({ preventScroll: true });
  };
  const resume = () => {
    if (graphicsLost || document.hidden || stranded()) return;
    started = true; paused = false; audio.start(); input.clear(); input.tilt.calibrate(); tiltMessage = ''; input.enabled = true; overlay.hidden = true;
    start.blur(); last = undefined; accumulator = 0; hudTime = 0; scene.performance.reset(); updateTiltUI(); updatePerformance();
  };
  start.disabled = false; start.textContent = 'Start driving  ›';
  start.addEventListener('click', resume);
  assistance.addEventListener('click', () => {
    if (!paused || graphicsLost || !car.requestRoadsideAssistance()) return;
    audio.resetTransient(); updateHUD(car.telemetry); updateAssistance();
    title.textContent = stranded() ? 'Roadside assistance.' : 'Ready to drive.'; menuText.textContent = 'Five litres of petrol added.';
    (repair.hidden ? start : repair).focus({ preventScroll: true });
  });
  repair.addEventListener('click', () => {
    if (!paused || graphicsLost || !car.requestEmergencyRepair()) return;
    cancelCruise(); audio.resetTransient(); updateHUD(car.telemetry); updateAssistance();
    title.textContent = stranded() ? 'Roadside assistance.' : 'Ready to drive.';
    menuText.textContent = 'Emergency repairs completed and engine cooled. Fuel is unchanged.';
    (assistance.hidden ? start : assistance).focus({ preventScroll: true });
  });
  const operate = (action: Selector | 'ignition' | 'parking') => {
    if (paused || graphicsLost) return;
    const brake = input.read().brake, wasRunning = car.telemetry.operation.running;
    const result: OperationResult = action === 'ignition' ? car.toggleIgnition(brake) :
      action === 'parking' ? car.toggleParkingBrake(brake) : car.selectGear(action, Number(input.acceleratorPressed));
    const messages: Record<OperationResult, string> = {
      ok: '', accelerator: 'Release the accelerator first', brake: 'Hold the brake pedal first', moving: 'Stop the car first',
      'park-neutral': 'Select P or N first', empty: 'No petrol · Request assistance', damaged: 'Engine disabled · Request emergency repair'
    };
    operationNotice = messages[result]; operationNoticeUntil = performance.now() + 3000;
    if (result === 'ok') cancelCruise();
    if (result === 'ok' && !wasRunning && car.telemetry.operation.running) audio.ignitionStart();
    updateHUD(car.telemetry, car.collisionTime > 0);
  };
  // Native click is not reliable for a secondary touch while another thumb holds
  // the brake. Activate on an owned pointer release; keep keyboard/AT click support.
  const bindControl = (button: HTMLButtonElement, activate: () => void) => {
    let pointer: number | null = null, epoch = -1;
    button.addEventListener('pointerdown', e => {
      if (paused || (pointer !== null && epoch === operationEpoch) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      pointer = e.pointerId; epoch = operationEpoch;
      try { button.setPointerCapture(pointer); } catch { /* Synthetic pointer or interrupted gesture. */ }
    });
    button.addEventListener('pointerup', e => {
      if (pointer !== e.pointerId) return;
      pointer = null;
      if (epoch !== operationEpoch) return;
      const rect = button.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) activate();
    });
    for (const type of ['pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, e => {
      if (pointer === e.pointerId) pointer = null;
    });
    button.addEventListener('click', e => { if (e.detail === 0 && !(e instanceof PointerEvent && e.pointerType)) activate(); });
  };
  for (const button of selectors) bindControl(button, () => operate(button.dataset.selector as Selector));
  bindControl(ignition, () => operate('ignition'));
  bindControl(parkingBrake, () => operate('parking'));
  const tabs = ['drive', 'equipment', 'cruise'] as const;
  const panels = ['.operation-panel', '.equipment-panel', '.cruise-panel'];
  let selectedBank: CockpitBank | null = 'drive';
  const switchBank = (bank: number) => {
    // Tapping the selected bank folds the controls into the dashboard. The
    // permanent steering-column shortcuts remain available while folded.
    selectedBank = toggleCockpitBank(selectedBank, tabs[bank]);
    operationEpoch++;
    document.querySelector<HTMLElement>('.vehicle-controls')!.dataset.bank = selectedBank ?? 'closed';
    tabs.forEach((name, i) => {
      document.querySelector<HTMLElement>(panels[i])!.hidden = name !== selectedBank;
      const tab = element(`${name}-panel-tab`);
      tab.setAttribute('aria-pressed', String(name === selectedBank));
      tab.setAttribute('aria-expanded', String(name === selectedBank));
    });
  };
  tabs.forEach((name, i) => bindControl(element<HTMLButtonElement>(`${name}-panel-tab`), () => { if (!paused) switchBank(i); }));
  const operateCruise = (action: CruiseAction) => {
    if (paused || graphicsLost) return;
    operationNotice = cruise.command(action, car.telemetry, input.read().brake, aligned() && car.collisionTime <= 0);
    operationNoticeUntil = performance.now() + 3000;
    updateCruise(); updateHUD(car.telemetry, car.collisionTime > 0);
  };
  for (const button of cruiseButtons) bindControl(button, () => operateCruise(button.dataset.cruise as CruiseAction));
  const operateEquipment = (action: EquipmentAction | 'horn') => {
    if (paused || graphicsLost) return;
    if (action === 'horn') { audio.horn(); return; }
    equipment.toggle(action, offset());
    if (equipment.state.signal !== 'off' && (action === 'left' || action === 'right' || action === 'hazard')) audio.indicatorClick();
    updateEquipment();
  };
  for (const button of equipmentButtons) bindControl(button, () => operateEquipment(button.dataset.equipment as EquipmentAction));
  for (const id of ['horn', 'quick-horn']) bindControl(element<HTMLButtonElement>(id), () => operateEquipment('horn'));
  window.addEventListener('keydown', e => {
    if (e.repeat || e.defaultPrevented || paused || graphicsLost || e.ctrlKey || e.metaKey || e.altKey ||
      e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    const actions: Record<string, Selector | 'ignition' | 'parking'> = {
      Digit1: 'P', Digit2: 'R', Digit3: 'N', Digit4: 'D', KeyP: 'P', KeyR: 'R', KeyN: 'N', KeyI: 'ignition', KeyB: 'parking'
    };
    const action = actions[e.code]; if (action) { e.preventDefault(); operate(action); }
    const equipmentActions: Record<string, EquipmentAction | 'horn'> = { KeyQ:'left', KeyE:'right', KeyX:'hazard', KeyL:'low', KeyK:'high', KeyH:'horn' };
    const command = equipmentActions[e.code]; if (command) { e.preventDefault(); operateEquipment(command); }
    const cruiseActions: Record<string, CruiseAction> = { KeyC:'mode', KeyT:'set', KeyY:'resume', KeyU:'cancel', Equal:'plus', Minus:'minus', NumpadAdd:'plus', NumpadSubtract:'minus' };
    const cruiseAction = cruiseActions[e.code]; if (cruiseAction) { e.preventDefault(); operateCruise(cruiseAction); }
  });
  element('pause').addEventListener('click', () => pause());
  element('reset').addEventListener('click', () => { if (graphicsLost) return; input.clear(); cancelCruise(); audio.resetTransient(); car.reset(); equipment.rebase(offset()); updateEquipment(); traffic.clearNear(car.progress); accumulator = 0; updateHUD(car.telemetry, car.collisionTime > 0); updateWheel(car.telemetry); scene.render(car, true); if (paused) updateAssistance(); });
  window.addEventListener('keydown', e => { if (e.code === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLSelectElement) && started && !graphicsLost) { e.preventDefault(); if (paused) resume(); else pause(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); input.clear(); input.tilt.invalidate(); } });
  window.addEventListener('pagehide', () => { pause(); input.clear(); input.tilt.invalidate(); });
  window.addEventListener('blur', () => pause());
  let lastAngle = screenAngle(), landscape = innerWidth >= innerHeight;
  const rotate = () => {
    const angle = screenAngle(), nextLandscape = innerWidth >= innerHeight;
    if (angle === lastAngle && nextLandscape === landscape) return;
    lastAngle = angle; landscape = nextLandscape;
    input.clear(); input.tilt.invalidate(); pause('Screen orientation changed. Get comfortable and resume driving.');
  };
  screen.orientation?.addEventListener?.('change', rotate);
  window.addEventListener('orientationchange', rotate);
  window.addEventListener('resize', rotate);
  document.addEventListener('fullscreenchange', () => { input.clear(); pause('Display mode changed. Resume when ready.'); });
  scene.renderer.domElement.addEventListener('webglcontextlost', (e: Event) => {
    e.preventDefault(); graphicsLost = true; pause(); audio.pause(); paused = true; input.enabled = false; input.clear();
    overlay.hidden = false; assistance.hidden = true; repair.hidden = true; title.textContent = 'Graphics interrupted'; menuText.textContent = 'Reload the page to restart the graphics engine.'; start.textContent = 'Reload required'; start.disabled = true;
  });
  scene.renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
  updateEquipment(); updateCruise(); scene.render(car); updateHUD(car.telemetry, car.collisionTime > 0); updateWheel(car.telemetry); updatePerformance(); updateTiltUI();
  // Observe the actual canvas container, including mobile browser toolbar and fullscreen changes.
  const resize = () => { if (!graphicsLost) { scene.resize(); if (paused) scene.render(car); } };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(element('view'));
  else window.addEventListener('resize', resize);
  // No paused frames or background time feed the fixed-step accumulator or adaptive policy.
  let throttle = 0;
  scene.renderer.setAnimationLoop((now: number) => {
    if (graphicsLost || document.hidden) return;
    const frameDt = last === undefined ? 0 : Math.max(0, (now - last) / 1000); last = now;
    if (!paused) {
      accumulator += Math.min(frameDt, 0.1);
      let recovered = false;
      while (accumulator >= STEP) {
        const progress = car.progress, recovery = car.recoveryCount;
        traffic.step({ progress, offset: roadOffset(car.body.translation().x, progress), speed: -car.body.linvel().z, signal: equipment.state.signal });
        const vehicles = traffic.activeVehicles();
        const lead = cruise.state.active && cruise.state.mode === 'adaptive' ? cruiseLeader(progress, offset(), vehicles) : undefined;
        const controls = cruise.apply(input.read(), car.telemetry, aligned() && car.collisionTime <= 0, lead);
        throttle = controls.brake > 0 ? 0 : controls.throttle;
        const beforeSpeed = car.telemetry.speed;
        car.step(controls, vehicles);
        if (car.collisionTime > 0 || car.recoveryCount !== recovery || !car.telemetry.operation.running || car.telemetry.condition.hot) cancelCruise();
        if (car.contactIds.length || car.guardrailContact) audio.collision(beforeSpeed);
        for (const id of car.contactIds) traffic.reportContact(id);
        if (car.recoveryCount !== recovery) { traffic.clearNear(car.progress); equipment.rebase(offset()); audio.resetTransient(); recovered = true; }
        else if (equipment.step(STEP, offset(), car.telemetry.steer, car.telemetry.operation.selector === 'D' && -car.body.linvel().z > 2)) audio.indicatorClick();
        accumulator -= STEP;
        if (stranded()) { pause(); break; }
      }
      if (audio.needsUpdate) {
        const p = car.body.translation(), v = car.body.linvel(), q = car.body.rotation();
        // Rotate the chassis-local +X axis into world space for stereo placement.
        const rightX = 1 - 2 * (q.y * q.y + q.z * q.z), rightZ = 2 * (q.x * q.z - q.w * q.y);
        const length = Math.hypot(rightX, rightZ) || 1;
        const sources = traffic.sample(car.progress).map(vehicle => {
          const pose = trafficPose(vehicle, car.worldOrigin);
          return { id: vehicle.id, x: pose.x, z: pose.z, vx: -Math.sin(pose.yaw) * vehicle.speed, vz: -Math.cos(pose.yaw) * vehicle.speed,
            speed: vehicle.speed, truck: vehicle.kind === 'truck', acceleration: vehicle.acceleration };
        });
        audio.update({ ...car.telemetry, throttle: car.telemetry.operation.running ? throttle : 0 }, { x: p.x, z: p.z, vx: v.x, vz: v.z, rightX: rightX / length, rightZ: rightZ / length }, sources);
      }
      updateEquipment(); updateCruise(); scene.adapt(frameDt); updateWheel(car.telemetry); scene.render(car, recovered);
    }
    hudTime += Math.min(frameDt, .1);
    if (hudTime >= .1) {
      hudTime = 0; if (!paused) updateHUD(car.telemetry, car.collisionTime > 0); updatePerformance(); updateTiltUI();
    }
  });
}
boot().catch((error: unknown) => {
  console.error(error); title.textContent = 'Unable to start';
  menuText.textContent = 'The graphics or physics engine could not start. Try a current browser with WebGL 2 support.';
  start.textContent = 'Reload game'; start.disabled = false; start.addEventListener('click', () => location.reload());
});
