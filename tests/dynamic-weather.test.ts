import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDynamicWeather, selectPrecipitation, advanceWeather, weatherDescription } from '../src/core/dynamic-weather.ts';
import { parseWeather, weatherProfile, weatherBrakeFactor } from '../src/core/weather.ts';
import { cycleWeatherProfile, solarState } from '../src/core/day-night.ts';
import { wetAudioMix } from '../src/core/wet-road.ts';
import { WindscreenState } from '../src/core/wipers.ts';
import { weatherDriver } from '../src/traffic/driver.ts';
import { Traffic, MAX_TRAFFIC } from '../src/traffic/traffic.ts';
import { CruiseControl } from '../src/core/cruise.ts';
import { FuelTank } from '../src/core/fuel.ts';
import { VehicleCondition } from '../src/core/condition.ts';
import type { Telemetry } from '../src/core/driving.ts';
const settings = { daylight:'day', precipitation:'auto' } as const;
const controls = { steer: .3, throttle: 0, brake: 0 };
const telemetry = (speed: number): Telemetry => ({ speed, rpm: 2500, gear: 4, distance: 0, steer: 0, offroad: false, fuel: new FuelTank().telemetry, condition: new VehicleCondition().telemetry, operation: { selector:'D', running:true, parkingBrake:false } });

test('automatic mode persists independently and rejects invalid episode state', () => {
  assert.deepEqual(parseWeather(JSON.stringify(settings)), settings);
  const initial = parseDynamicWeather(null);
  for (const raw of ['bad','null','{}','{"target":0,"remaining":-1}']) assert.deepEqual(parseDynamicWeather(raw),initial);
  advanceWeather(initial, 100);
  assert.deepEqual(parseDynamicWeather(JSON.stringify(initial)),initial);
});
test('seeded episodes progress deterministically with gradual rain and persistent water', () => {
  const a = parseDynamicWeather(null), b = parseDynamicWeather(null);
  advanceWeather(a,75); advanceWeather(b,75);
  assert.equal(a.intensity,0);
  advanceWeather(a,3); advanceWeather(b,3);
  assert.ok(a.intensity > 0 && a.intensity < .45 && a.wetness > 0);
  assert.deepEqual(a,b);
  for (let i=0;i<100;i++) { advanceWeather(a,30); advanceWeather(b,30); assert.deepEqual(a,b); assert.ok(a.intensity>=0 && a.intensity<=1 && a.wetness>=0 && a.wetness<=1); }
  const saved = parseDynamicWeather(JSON.stringify(a)); advanceWeather(a,120); advanceWeather(saved,120); assert.deepEqual(a,saved);
});
test('rain ends before road dries, and inactive simulation never changes weather', () => {
  const state = parseDynamicWeather(null); Object.assign(state,{ intensity:1, wetness:1, target:0, remaining:150 });
  advanceWeather(state,20); assert.equal(state.intensity,0); assert.ok(state.wetness>.9);
  assert.equal(weatherDescription(state),'Clear · drying road');
  const saved = {...state}; for (const dt of [0,-1,NaN,Infinity]) advanceWeather(state,dt); assert.deepEqual(state,saved);
  advanceWeather(state,100); assert.equal(state.wetness,0); assert.equal(weatherDescription(state),'Clear · dry road');
});
test('manual presets override immediately; auto inherits the present surface', () => {
  const state = parseDynamicWeather(null);
  selectPrecipitation(state,'rain'); assert.equal(state.intensity,.45); assert.equal(state.wetness,.75);
  selectPrecipitation(state,'auto'); assert.equal(state.intensity,.45); assert.equal(state.wetness,.75);
  selectPrecipitation(state,'heavy'); assert.equal(state.intensity,1); assert.equal(state.wetness,1);
  selectPrecipitation(state,'auto'); assert.equal(state.target,1); assert.equal(state.wetness,1);
  selectPrecipitation(state,'clear'); assert.equal(state.intensity,0); assert.equal(state.wetness,0);
});
test('surface grip and braking follow wetness, fog follows rainfall, solar model preserves both', () => {
  const dry = weatherProfile(settings,{intensity:0,wetness:0});
  const drying = weatherProfile(settings,{intensity:0,wetness:.5});
  const rainy = weatherProfile(settings,{intensity:.5,wetness:.5});
  assert.equal(drying.fogFar,dry.fogFar); assert.ok(rainy.fogFar<dry.fogFar);
  assert.equal(drying.grip,rainy.grip); assert.ok(drying.grip<1 && drying.grip>.68);
  assert.ok(drying.braking<1 && drying.braking>.72); assert.equal(weatherBrakeFactor(drying,true),1);
  assert.equal(cycleWeatherProfile(settings,solarState(0),drying).wetness,.5);
});
test('rain audio and droplets follow intensity while tire hiss survives rainfall', () => {
  const light = wetAudioMix(true,100,false,.2,.8), heavy = wetAudioMix(true,100,false,1,.8), drying = wetAudioMix(false,100,false,0,.8);
  assert.ok(light.rain<heavy.rain); assert.equal(drying.rain,0); assert.equal(drying.tire,heavy.tire); assert.ok(drying.tire>0);
  const a=new WindscreenState(), b=new WindscreenState();
  for(let i=0;i<60;i++){a.step(1/60,true,50,.2);b.step(1/60,true,50,1);}
  assert.ok(a.drops.length>0 && a.drops.length<b.drops.length);
});
test('wet traffic uses lower target speed, increased gaps and preserves baseline driver traits', () => {
  const dry=new Traffic(2026,false), wet=new Traffic(2026,false);
  const base=dry.activeVehicles()[0].profile, adjusted=weatherDriver(base,1);
  assert.equal(weatherDriver(base,0),base); assert.ok(adjusted.desiredSpeed<base.desiredSpeed && adjusted.headway>base.headway && adjusted.minimumGap>base.minimumGap);
  for(let i=0;i<900;i++){dry.step();wet.step(undefined,1);}
  const others=new Map(dry.activeVehicles().map(v=>[v.id,v]));
  const comparable=wet.activeVehicles().filter(v=>others.has(v.id));
  assert.ok(comparable.length>0); assert.ok(comparable.reduce((n,v)=>n+v.speed,0)<comparable.reduce((n,v)=>n+others.get(v.id)!.speed,0));
  for(const v of comparable) assert.deepEqual(v.profile,others.get(v.id)!.profile);
  assert.ok(wet.activeCount<=MAX_TRAFFIC);
});
test('ACC increases following distance and reduces effective speed without changing set target', () => {
  const acc = new CruiseControl(); acc.command('mode',telemetry(180),0); acc.command('set',telemetry(180),0);
  const dry=acc.apply(controls,telemetry(160),true,undefined,0), wet=acc.apply(controls,telemetry(160),true,undefined,1);
  assert.ok(dry.throttle>0 && wet.brake>0); assert.equal(acc.state.target,180);
  const lead={gap:65,speed:100/3.6}; acc.command('set',telemetry(100),0);
  const dryFollow=acc.apply(controls,telemetry(100),true,lead,0), wetFollow=acc.apply(controls,telemetry(100),true,lead,1);
  assert.ok(wetFollow.brake>dryFollow.brake); assert.equal(wetFollow.steer,controls.steer);
  const cc=new CruiseControl();cc.command('set',telemetry(180),0);assert.deepEqual(cc.apply(controls,telemetry(160),true,undefined,0),cc.apply(controls,telemetry(160),true,undefined,1));
});
