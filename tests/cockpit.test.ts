import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactWarning, toggleCockpitBank } from '../src/core/cockpit.ts';

test('cockpit bank can be switched, folded and reopened', () => {
  assert.equal(toggleCockpitBank('drive', 'equipment'), 'equipment');
  assert.equal(toggleCockpitBank('equipment', 'equipment'), null);
  assert.equal(toggleCockpitBank(null, 'cruise'), 'cruise');
  assert.equal(toggleCockpitBank('cruise', 'drive'), 'drive');
  assert.equal(toggleCockpitBank('drive', 'quick'), 'quick');
  assert.equal(toggleCockpitBank('quick', 'quick'), null);
});
test('compact cockpit preserves warning headings', () => {
  assert.equal(compactWarning('OUT OF FUEL · Brake to a stop for assistance'), 'OUT OF FUEL');
  assert.equal(compactWarning('ENGINE HOT · Ease off the accelerator'), 'ENGINE HOT');
  assert.equal(compactWarning('REPAIR · Pause for service'), 'REPAIR');
  assert.equal(compactWarning(''), '');
});
test('operation interlocks use concise actionable warnings', () => {
  assert.equal(compactWarning('Release the accelerator first'), 'RELEASE GAS');
  assert.equal(compactWarning('Hold the brake pedal first'), 'HOLD BRAKE');
  assert.equal(compactWarning('Stop the car first'), 'STOP CAR');
  assert.equal(compactWarning('Select P or N first'), 'SELECT P/N');
});

test('compact traffic warnings retain the distance to the obstruction', () => {
  assert.equal(compactWarning('QUEUE · 120 m to obstruction · right lane blocked · Slow down'), 'QUEUE 120m');
  assert.equal(compactWarning('BREAKDOWN · 0 m to obstruction · left lane blocked · Slow down'), 'BREAKDOWN 0m');
});
