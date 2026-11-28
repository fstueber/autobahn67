import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WindscreenState, WIPER_ARMS, MAX_GLASS_DROPS, bladeAngle, sweptDrop, nextWiperMode } from '../src/core/wipers.ts';
import type { WiperMode } from '../src/core/wipers.ts';
const advance = (glass: WindscreenState, seconds: number, rain = false, speed = 0) => {
  for (let i=0;i<Math.round(seconds*60);i++) glass.step(1/60,rain,speed);
};
test('wiper modes cycle through off, intermittent, low and high', () => {
  let mode: WiperMode = 'off';
  for (const expected of ['intermittent','slow','fast','off']) { mode=nextWiperMode(mode); assert.equal(mode,expected); }
});
test('rain accumulates bounded droplets, dry glass does not accumulate, clear removes droplets', () => {
  const glass = new WindscreenState(); advance(glass,5); assert.equal(glass.drops.length,0);
  advance(glass,5,true,100); assert.ok(glass.drops.length>100);
  advance(glass,60,true,190); assert.ok(glass.drops.length<=MAX_GLASS_DROPS);
  glass.clearDrops(); assert.equal(glass.drops.length,0);
});
test('intermittent wipers park between cycles; fast moves faster than slow', () => {
  const glass = new WindscreenState(); glass.mode='intermittent'; advance(glass,.5); assert.ok(glass.position>0);
  advance(glass,1); assert.ok(glass.parked); advance(glass,.8); assert.ok(glass.parked);
  advance(glass,1); assert.ok(!glass.parked);
  const low = new WindscreenState(), high = new WindscreenState(); low.mode='slow'; high.mode='fast';
  advance(low,.2); advance(high,.2); assert.ok(high.position>low.position);
});
test('switching off finishes the stroke and stays parked; invalid elapsed time does nothing', () => {
  const glass = new WindscreenState(); glass.mode='fast'; advance(glass,.2); const before=glass.position;
  glass.step(NaN,true,100); glass.step(-1,true,100); assert.equal(glass.position,before);
  glass.mode='off'; advance(glass,2); assert.ok(glass.parked); advance(glass,5); assert.ok(glass.parked);
});
test('a blade removes swept droplets but not drops outside its actual sector', () => {
  const arm=WIPER_ARMS[0], angle=bladeAngle(arm,.5);
  const inside={x:arm.x+Math.cos(angle)*300,y:arm.y+Math.sin(angle)*300,size:3,age:0};
  const outside={x:10,y:10,size:3,age:0};
  assert.equal(sweptDrop(inside,.4,.6),true); assert.equal(sweptDrop(inside,.6,.4),true);
  assert.equal(sweptDrop(outside,0,1),false); assert.equal(sweptDrop(inside,0,.1),false);
  const glass=new WindscreenState(); glass.drops.push({...inside},{...outside}); glass.mode='slow'; advance(glass,.9);
  assert.equal(glass.drops.length,1); assert.equal(glass.drops[0].x,outside.x);
});
test('running wipers reduces droplet coverage under identical rainfall', () => {
  const off=new WindscreenState(), fast=new WindscreenState(); fast.mode='fast';
  advance(off,12,true,100); advance(fast,12,true,100);
  assert.ok(fast.drops.length < off.drops.length, `${fast.drops.length} vs ${off.drops.length}`);
});
