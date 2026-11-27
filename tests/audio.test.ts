import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_AUDIO, parseAudioSettings, engineMix, dopplerFactor, trafficSound, selectTrafficSounds, MAX_AUDIO_VOICES } from '../src/core/audio.ts';
import type { Listener, SoundVehicle } from '../src/core/audio.ts';
const listener: Listener = { x: 0, z: 0, vx: 0, vz: 0, rightX: 1, rightZ: 0 };
const source = (id = 'a', x = 5, z = -20): SoundVehicle => ({ id, x, z, vx: 0, vz: -20, speed: 20, truck: false, acceleration: 0 });
const idle = { rpm: 850, speed: 0, throttle: 0, offroad: false, gear: 1 };
test('audio settings are backward compatible and validated independently', () => {
  for (const value of [null, 'null', '{}', 'bad', '[]']) assert.deepEqual(parseAudioSettings(value), DEFAULT_AUDIO);
  assert.deepEqual(parseAudioSettings('{"muted":true,"master":4,"engine":-1,"traffic":"bad","effects":0}'), { muted: true, master: 1, engine: 0, traffic: .55, effects: 0 });
});
test('engine firing frequency scales with RPM; throttle increases level and cutoff', () => {
  const base = engineMix(idle), rev = engineMix({ ...idle, rpm: 3000 }), load = engineMix({ ...idle, throttle: 1 });
  assert.equal(rev.frequency, 100); assert.equal(base.frequency, 850 / 30);
  assert.ok(load.engine > base.engine && load.cutoff > base.cutoff);
});
test('wind and tires are silent at rest, grow with speed, and react to grass', () => {
  const base = engineMix(idle), road = engineMix({ ...idle, speed: 100 }), grass = engineMix({ ...idle, speed: 100, offroad: true });
  assert.equal(base.wind, 0); assert.equal(base.road, 0); assert.ok(road.wind > 0 && road.road > 0);
  assert.ok(grass.road > road.road && grass.roadCutoff < road.roadCutoff);
});
test('Doppler pitch rises on approach and falls when receding', () => {
  assert.equal(dopplerFactor(0, 0), 1); assert.ok(dopplerFactor(25, 30) > 1); assert.ok(dopplerFactor(-25, -30) < 1);
  assert.ok(dopplerFactor(10000, 10000) <= 1.55);
  const approach = trafficSound(listener, { ...source('a', 0, -20), vz: 20 })!;
  const depart = trafficSound(listener, { ...source('a', 0, 20), vz: 20 })!;
  assert.ok(approach.frequency > depart.frequency);
});
test('traffic stereo placement follows heading and is symmetric', () => {
  const right = trafficSound(listener, source('a', 10, 0))!, left = trafficSound(listener, source('b', -10, 0))!;
  assert.equal(right.pan, 1); assert.equal(left.pan, -1);
  assert.equal(trafficSound({ ...listener, rightX: -1 }, source('a', 10, 0))!.pan, -1);
});
test('traffic gain attenuates with distance; trucks have lower pitch', () => {
  const close = trafficSound(listener, source('a', 5, 0))!, far = trafficSound(listener, source('a', 50, 0))!;
  assert.ok(close.gain > far.gain); assert.equal(trafficSound(listener, source('a', 100, 0)), null);
  const truck = trafficSound(listener, { ...source('a', 5, 0), truck: true })!;
  assert.ok(truck.frequency < close.frequency);
});
test('audio voices select nearest sources deterministically and remain bounded', () => {
  const many = Array.from({ length: 48 }, (_, i) => source(String(i).padStart(2, '0'), i + 1, 0)).reverse();
  const selected = selectTrafficSounds(listener, many);
  assert.equal(selected.length, MAX_AUDIO_VOICES); assert.deepEqual(selected.map(s => s.id), ['00', '01', '02', '03', '04', '05']);
});
test('invalid samples cannot produce non-finite engine parameters or traffic nodes', () => {
  assert.ok(Object.values(engineMix({ ...idle, rpm: NaN, throttle: Infinity, speed: NaN })).every(Number.isFinite));
  assert.equal(trafficSound(listener, { ...source(), x: NaN }), null);
});

test('empty tank silences engine but leaves rolling and wind sounds available', () => {
  const mix = engineMix({ ...idle, rpm: 0, throttle: 1, speed: 90 });
  assert.equal(mix.engine, 0); assert.ok(mix.road > 0 && mix.wind > 0);
});
