import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dialAngle, toggleCockpitBank } from '../src/core/cockpit.ts';

test('cockpit bank can be switched, folded and reopened', () => {
  assert.equal(toggleCockpitBank('drive', 'equipment'), 'equipment');
  assert.equal(toggleCockpitBank('equipment', 'equipment'), null);
  assert.equal(toggleCockpitBank(null, 'cruise'), 'cruise');
  assert.equal(toggleCockpitBank('cruise', 'drive'), 'drive');
  assert.equal(toggleCockpitBank('drive', 'quick'), 'quick');
  assert.equal(toggleCockpitBank('quick', 'quick'), null);
});
test('instrument scale has the correct endpoints and midpoint', () => {
  assert.equal(dialAngle(0, 190), -126);
  assert.equal(dialAngle(95, 190), 0);
  assert.equal(dialAngle(190, 190), 126);
  assert.equal(dialAngle(3300, 6600), 0);
});
test('instrument needles clamp out of range and invalid readings', () => {
  assert.equal(dialAngle(-1, 190), -126);
  assert.equal(dialAngle(250, 190), 126);
  assert.equal(dialAngle(NaN, 190), -126);
  assert.equal(dialAngle(1, 0), -126);
  assert.equal(dialAngle(1, Infinity), -126);
});
