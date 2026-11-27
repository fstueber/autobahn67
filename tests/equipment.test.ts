import test from 'node:test';
import assert from 'node:assert/strict';
import { VehicleEquipment } from '../src/core/equipment.ts';
import { playerSignalsTowardLane, laneOffset } from '../src/traffic/traffic.ts';

test('directional signals toggle and are mutually exclusive', () => {
  const e = new VehicleEquipment();
  assert.equal(e.state.signal, 'off');
  e.toggle('left', 0); assert.deepEqual(e.state, {signal:'left',beam:'off',leftOn:true,rightOn:false});
  e.toggle('right', 0); assert.equal(e.state.leftOn,false); assert.equal(e.state.rightOn,true);
  e.toggle('right', 0); assert.equal(e.state.signal,'off');
});
test('hazards flash both sides and never automatically cancel', () => {
  const e = new VehicleEquipment(); e.toggle('hazard',0);
  assert.equal(e.state.leftOn,true); assert.equal(e.state.rightOn,true);
  assert.equal(e.step(.5,4,1,true),true); assert.equal(e.state.leftOn,false); assert.equal(e.state.rightOn,false);
  assert.equal(e.step(.5,4,0,true),true); assert.equal(e.state.leftOn,true); assert.equal(e.state.signal,'hazard');
});
test('blink phase advances only on valid elapsed simulation time', () => {
  const e = new VehicleEquipment(); e.toggle('left',0);
  assert.equal(e.step(.25,0,0,false),false); assert.equal(e.state.leftOn,true);
  for (const dt of [0,-1,NaN,Infinity]) assert.equal(e.step(dt,0,0,false),false);
  assert.equal(e.step(.25,0,0,false),true); assert.equal(e.state.leftOn,false);
});
test('indicator cancels after lateral movement and recentering, in either direction', () => {
  for (const [signal, sign] of [['left',-1],['right',1]] as const) {
    const e = new VehicleEquipment(); e.toggle(signal,0);
    e.step(.2,sign*.5,sign*.5,true); e.step(.2,sign*2.5,-sign*.3,true);
    assert.equal(e.state.signal,signal); e.step(.1,sign*3,0,true); assert.equal(e.state.signal,'off');
  }
});
test('small steering corrections, reverse and teleport do not cancel a signal', () => {
  const e = new VehicleEquipment(); e.toggle('right',0);
  e.step(.1,.5,.5,true); e.step(.1,.5,0,true); assert.equal(e.state.signal,'right');
  e.step(.1,5,.5,false); e.step(.1,5,0,false); assert.equal(e.state.signal,'right');
  e.rebase(100); e.step(.1,100,0,true); assert.equal(e.state.signal,'right');
});
test('headlight modes are independent from indicators and high returns to low', () => {
  const e = new VehicleEquipment(); e.toggle('left',0); e.toggle('low',0); assert.equal(e.state.beam,'low');
  e.toggle('high',0); assert.equal(e.state.beam,'high'); e.toggle('high',0); assert.equal(e.state.beam,'low');
  e.toggle('low',0); assert.equal(e.state.beam,'off'); assert.equal(e.state.signal,'left');
});
test('AI predicts only the adjacent indicated lane in the normal direction', () => {
  const p = {progress:0,offset:laneOffset(1,1),speed:20,signal:'left'} as const;
  assert.equal(playerSignalsTowardLane(p,1,2),true);
  assert.equal(playerSignalsTowardLane(p,1,0),false);
  assert.equal(playerSignalsTowardLane(p,-1,2),false);
  assert.equal(playerSignalsTowardLane({...p,signal:'right'},1,0),true);
  for (const signal of ['off','hazard'] as const) assert.equal(playerSignalsTowardLane({...p,signal},1,2),false);
  assert.equal(playerSignalsTowardLane({...p,speed:-2},1,2),false);
  assert.equal(playerSignalsTowardLane({...p,offset:laneOffset(1,2)},1,3),false);
});
