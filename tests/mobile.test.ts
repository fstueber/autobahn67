import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleDelta, DEFAULT_SETTINGS, dragSteering, parseSettings, PerformancePolicy, screenRoll, tiltSteering } from '../src/core/mobile.ts';

test('settings recover from invalid storage and preserve individual valid values', () => {
  for (const input of [null, '{', 'null', '42', '[]']) assert.deepEqual(parseSettings(input), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings('{"quality":"low","sensitivity":"bad","showFps":true}'), { quality: 'low', sensitivity: 'normal', showFps: true, mirrorQuality: 'auto' });
  assert.deepEqual(parseSettings('{"quality":"high","sensitivity":"quick","showFps":"yes"}'), { quality: 'high', sensitivity: 'quick', showFps: false, mirrorQuality: 'auto' });
});
test('drag steering has a dead zone, symmetric response and clamps at full lock', () => {
  assert.equal(dragSteering(2, 150, 'normal'), 0);
  assert.equal(dragSteering(-1000, 150, 'normal'), -1);
  assert.equal(dragSteering(1000, 150, 'normal'), 1);
  assert.equal(dragSteering(-25, 150, 'normal'), -dragSteering(25, 150, 'normal'));
});
test('steering sensitivity and wheel width affect drag response', () => {
  assert.ok(dragSteering(30, 160, 'quick') > dragSteering(30, 160, 'normal'));
  assert.ok(dragSteering(30, 160, 'normal') > dragSteering(30, 160, 'gentle'));
  assert.ok(dragSteering(30, 160, 'normal') > dragSteering(30, 240, 'normal'));
});
test('screen roll accounts for both landscape orientations and portrait', () => {
  const close = (a: number | null, b: number) => assert.ok(a !== null && Math.abs(a - b) < 1e-8, `${a} != ${b}`);
  close(screenRoll(0, -90, 90), 0);
  close(screenRoll(20, -90, 90), 20);
  close(screenRoll(-20, 90, 270), 20);
  close(screenRoll(70, 90, 0), 20);
  close(screenRoll(70, -90, 0), -20);
});
test('screen roll rejects invalid or flat sensor poses', () => {
  assert.equal(screenRoll(null, 0, 0), null);
  assert.equal(screenRoll(0, null, 0), null);
  assert.equal(screenRoll(0, 0, 0), null);
  assert.equal(screenRoll(NaN, 0, 0), null);
});
test('tilt steering is calibrated, symmetric, sensitivity dependent and wraps at 180 degrees', () => {
  assert.equal(angleDelta(-179, 179), 2);
  assert.equal(angleDelta(179, -179), -2);
  assert.equal(tiltSteering(12, 10, 'normal'), 0);
  assert.equal(tiltSteering(40, 10, 'normal'), 1);
  assert.equal(tiltSteering(-20, 10, 'normal'), -1);
  assert.ok(tiltSteering(20, 10, 'quick') > tiltSteering(20, 10, 'gentle'));
});
const frames = (policy: PerformancePolicy, fps: number, seconds = 2.1) => { for (let i = 0; i < fps * seconds; i++) policy.sample(1 / fps); };
test('automatic quality reduces on slow devices, stops at the lower bound', () => {
  const policy = new PerformancePolicy(); frames(policy, 30);
  assert.equal(policy.scale, .9); assert.ok(Math.abs(policy.fps! - 30) < .01);
  frames(policy, 30, 20); assert.equal(policy.scale, .6);
});
test('automatic quality requires sustained recovery and does not oscillate in the middle band', () => {
  const policy = new PerformancePolicy(); frames(policy, 30); policy.reset();
  frames(policy, 50); assert.equal(policy.scale, .9); policy.reset();
  frames(policy, 60); assert.equal(policy.scale, .9);
  frames(policy, 60); assert.equal(policy.scale, .95);
  frames(policy, 60, 10); assert.equal(policy.scale, 1);
});
test('fixed quality measures FPS without changing scale', () => {
  const policy = new PerformancePolicy();
  for (const [quality, scale] of [['low', .65], ['balanced', .85], ['high', 1]] as const) {
    policy.setQuality(quality); frames(policy, 25, 5);
    assert.equal(policy.scale, scale); assert.ok(Math.abs(policy.fps! - 25) < .01);
  }
});
test('pauses and long gaps reset performance samples without lowering quality', () => {
  const policy = new PerformancePolicy(); frames(policy, 30); policy.reset();
  assert.equal(policy.scale, .9); assert.equal(policy.fps, null);
  frames(policy, 30, 1.5); policy.sample(2); policy.sample(NaN); policy.sample(-1);
  frames(policy, 60, 1); assert.equal(policy.fps, null); assert.equal(policy.scale, .9);
  policy.setQuality('auto'); assert.equal(policy.scale, 1);
});
