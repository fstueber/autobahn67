import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WEATHER, parseWeather, weatherProfile, weatherBrakeFactor } from '../src/core/weather.ts';

test('weather defaults preserve dry daylight and parse old or invalid storage', () => {
  for (const raw of [null, '', 'broken', 'null', '[]', '{"daylight":42,"precipitation":"snow"}']) assert.deepEqual(parseWeather(raw), DEFAULT_WEATHER);
  assert.deepEqual(parseWeather('{"daylight":"night","precipitation":false}'), { daylight:'night', precipitation:'clear' });
  assert.deepEqual(parseWeather('{"precipitation":"rain"}'), { daylight:'day', precipitation:'rain' });
});
test('day/night and clear/rain combine independently and roundtrip through storage', () => {
  for (const daylight of ['day','night'] as const) for (const precipitation of ['clear','rain'] as const) {
    const settings = { daylight, precipitation };
    assert.deepEqual(parseWeather(JSON.stringify(settings)), settings);
    const p = weatherProfile(settings);
    assert.equal(p.night, daylight === 'night'); assert.equal(p.rain, precipitation === 'rain');
    assert.ok(p.fogNear >= 0 && p.fogFar > p.fogNear);
    assert.ok(p.hemisphere > 0 && p.sunlight >= 0);
  }
});
test('darkness changes visibility, not traction; rain reduces grip and service braking', () => {
  const day = weatherProfile(DEFAULT_WEATHER), night = weatherProfile({ daylight:'night', precipitation:'clear' });
  assert.equal(day.grip, 1); assert.equal(day.braking, 1);
  assert.equal(night.grip, day.grip); assert.equal(night.braking, day.braking);
  assert.ok(night.hemisphere < day.hemisphere); assert.equal(night.sunlight, 0);
  for (const daylight of ['day','night'] as const) {
    const clear = weatherProfile({ daylight, precipitation:'clear' });
    const wet = weatherProfile({ daylight, precipitation:'rain' });
    assert.ok(wet.fogFar < clear.fogFar && wet.fogNear < clear.fogNear);
    assert.ok(wet.grip > 0 && wet.grip < clear.grip);
    assert.ok(wet.braking > 0 && wet.braking < clear.braking);
    assert.equal(weatherBrakeFactor(wet, false), wet.braking);
    assert.equal(weatherBrakeFactor(wet, true), 1);
  }
});
