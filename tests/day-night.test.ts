import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClock, advanceClock, clockText, parseClockTime, solarState, cycleWeatherProfile } from '../src/core/day-night.ts';
import { weatherProfile } from '../src/core/weather.ts';

test('clock storage is safe, preserves manual default and validates supported rates', () => {
  for (const raw of [null, '', 'bad', '[]', '{"automatic":1,"minute":"10","rate":0}'])
    assert.deepEqual(parseClock(raw), {automatic:false,minute:720,rate:60});
  const clock = parseClock('{"automatic":true,"minute":1455.5,"rate":120}');
  assert.deepEqual(clock, {automatic:true,minute:15.5,rate:120});
  assert.deepEqual(parseClock(JSON.stringify(clock)), clock);
});
test('clock advances only in automatic mode, wraps midnight and uses simulation seconds', () => {
  const clock = parseClock(null); advanceClock(clock, 100); assert.equal(clock.minute,720);
  clock.automatic=true; clock.minute=1439; advanceClock(clock,2); assert.equal(clock.minute,1);
  clock.rate=30; advanceClock(clock,10); assert.equal(clock.minute,6);
  clock.rate=120; advanceClock(clock,5); assert.equal(clock.minute,16);
  for (const dt of [NaN, Infinity, -1, 0]) advanceClock(clock,dt);
  assert.equal(clock.minute,16);
});
test('clock display and editor use valid 24-hour local simulated times', () => {
  assert.equal(clockText(1439.9),'23:59'); assert.equal(clockText(1440),'00:00'); assert.equal(clockText(-1),'23:59');
  assert.equal(parseClockTime('06:30'),390); assert.equal(parseClockTime('00:00'),0);
  for (const s of ['24:00','6:30','13:60','','12:30:00']) assert.equal(parseClockTime(s),undefined);
});
test('sunrise, noon, sunset and midnight follow a continuous solar orbit', () => {
  const dawn=solarState(360), noon=solarState(720), dusk=solarState(1080), midnight=solarState(0);
  assert.equal(dawn.phase,'Sunrise'); assert.equal(dusk.phase,'Sunset'); assert.equal(noon.phase,'Daylight'); assert.equal(midnight.phase,'Darkness');
  assert.equal(noon.daylight,1); assert.equal(midnight.daylight,0); assert.equal(midnight.direct,0);
  assert.ok(dawn.twilight>.9 && dusk.twilight>.9); assert.ok(dawn.sun[0]<0 && dusk.sun[0]>0);
  assert.ok(noon.sun[1]>0 && midnight.moon[1]>0);
  for (let minute=0;minute<1440;minute++) {
    const a=solarState(minute), b=solarState(minute+1);
    assert.ok(Math.abs(a.daylight-b.daylight)<.03);
    assert.ok(Math.hypot(...a.sun)>.8 && Math.hypot(...a.moon)>.8);
    assert.ok(Math.hypot(...a.sun.map((v,i)=>v-b.sun[i]))<.01);
  }
});
test('continuous lighting preserves rain traction and matches fixed endpoints', () => {
  for (const precipitation of ['clear','rain'] as const) {
    const day = weatherProfile({daylight:'day',precipitation});
    const night = weatherProfile({daylight:'night',precipitation});
    const settings = {daylight:'day' as const, precipitation};
    assert.deepEqual(cycleWeatherProfile(settings,solarState(720)),day);
    assert.deepEqual(cycleWeatherProfile(settings,solarState(0)),night);
    for (let m=0;m<1440;m+=5) {
      const p=cycleWeatherProfile(settings,solarState(m));
      assert.equal(p.grip,day.grip); assert.equal(p.braking,day.braking);
      assert.ok(p.fogFar>p.fogNear && p.hemisphere>=night.hemisphere && p.hemisphere<=day.hemisphere);
      assert.ok(p.sunlight>=0 && p.sunlight<=day.sunlight);
    }
  }
});
