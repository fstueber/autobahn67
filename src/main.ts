import { roadOffset, STEP } from './core/driving.ts';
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
import type { Telemetry } from './core/driving.ts';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing UI element: ${id}`);
  return result as T;
}
const overlay = element('overlay'), start = element<HTMLButtonElement>('start');
const title = element('menu-title'), menuText = element('menu-text');
const speed = element('speed'), rpm = element('rpm'), gear = element('gear'), distance = element('distance');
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
  text(gear, String(t.gear)); text(distance, (t.distance / 1000).toFixed(1));
  rpmNeedle.style.transform = `rotate(${-126 + t.rpm / 6600 * 252}deg)`;
  speedNeedle.style.transform = `rotate(${-126 + t.speed / 190 * 252}deg)`;
  warning.hidden = !t.offroad && !collision;
  text(warning, collision ? 'CONTACT · Ease off and continue carefully' : 'OFF ROAD · Slow down or return to the road');
}
function updateWheel(t: Telemetry): void { wheelArt.style.transform = `rotate(${t.steer * 115}deg)`; }

async function boot(): Promise<void> {
  await initializePhysics();
  const car = new Car(), traffic = new Traffic(), scene = new DrivingScene(element('view'), traffic);
  let paused = true, started = false, graphicsLost = false, last: number | undefined, accumulator = 0, hudTime = 0;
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
  const pause = (reason = 'Your car is waiting. Resume whenever you are ready.') => {
    if (!started || paused) return;
    paused = true; audio.pause(); updateAudioStatus(); input.enabled = false; input.clear(); input.tilt.invalidate(); accumulator = 0; last = undefined;
    scene.performance.reset(); updateHUD(car.telemetry, car.collisionTime > 0); updatePerformance(); updateTiltUI();
    title.textContent = 'Pit stop.'; menuText.textContent = reason;
    start.textContent = 'Resume drive'; overlay.hidden = false; overlay.scrollTop = 0;
    if (!document.hidden && document.hasFocus()) start.focus({ preventScroll: true });
  };
  const resume = () => {
    if (graphicsLost || document.hidden) return;
    started = true; paused = false; audio.start(); input.clear(); input.tilt.calibrate(); tiltMessage = ''; input.enabled = true; overlay.hidden = true;
    start.blur(); last = undefined; accumulator = 0; hudTime = 0; scene.performance.reset(); updateTiltUI(); updatePerformance();
  };
  start.disabled = false; start.textContent = 'Start driving  ›';
  start.addEventListener('click', resume);
  element('pause').addEventListener('click', () => pause());
  element('reset').addEventListener('click', () => { if (graphicsLost) return; input.clear(); audio.resetTransient(); car.reset(); traffic.clearNear(car.progress); accumulator = 0; updateHUD(car.telemetry, car.collisionTime > 0); updateWheel(car.telemetry); scene.render(car, true); });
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
  scene.renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault(); graphicsLost = true; pause(); audio.pause(); paused = true; input.enabled = false; input.clear();
    overlay.hidden = false; title.textContent = 'Graphics interrupted'; menuText.textContent = 'Reload the page to restart the graphics engine.'; start.textContent = 'Reload required'; start.disabled = true;
  });
  scene.renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
  scene.render(car); updateHUD(car.telemetry, car.collisionTime > 0); updateWheel(car.telemetry); updatePerformance(); updateTiltUI();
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
        traffic.step({ progress, offset: roadOffset(car.body.translation().x, progress), speed: -car.body.linvel().z });
        const controls = input.read(); throttle = controls.brake > 0 ? 0 : controls.throttle;
        const beforeSpeed = car.telemetry.speed;
        car.step(controls, traffic.activeVehicles());
        if (car.contactIds.length) audio.collision(beforeSpeed);
        for (const id of car.contactIds) traffic.reportContact(id);
        if (car.recoveryCount !== recovery) { traffic.clearNear(car.progress); audio.resetTransient(); recovered = true; }
        accumulator -= STEP;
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
        audio.update({ ...car.telemetry, throttle }, { x: p.x, z: p.z, vx: v.x, vz: v.z, rightX: rightX / length, rightZ: rightZ / length }, sources);
      }
      scene.adapt(frameDt); updateWheel(car.telemetry); scene.render(car, recovered);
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
