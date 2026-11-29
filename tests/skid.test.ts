import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWeather, weatherProfile } from '../src/core/weather.ts';
import { SKID_DURATION, SKID_COOLDOWN, skidChance, skidMotion } from '../src/traffic/skid.ts';
import { Traffic, laneOffset, trafficPose, MAX_TRAFFIC } from '../src/traffic/traffic.ts';
import { STEP } from '../src/core/driving.ts';

test('heavy rain persists and is more severe than ordinary rain in both lighting modes', () => {
  for (const daylight of ['day','night'] as const) {
    const heavy = { daylight, precipitation:'heavy' } as const;
    assert.deepEqual(parseWeather(JSON.stringify(heavy)), heavy);
    const a = weatherProfile(heavy), b = weatherProfile({daylight, precipitation:'rain'});
    assert.equal(a.intensity,1); assert.equal(a.wetness,1);
    assert.ok(a.fogFar < b.fogFar && a.grip < b.grip && a.braking < b.braking);
  }
});
test('skids require both heavy rain and wet asphalt', () => {
  for (const [i,w] of [[0,1],[.45,1],[1,.5],[NaN,1],[1,NaN]]) assert.equal(skidChance(i,w),0);
  assert.ok(skidChance(.85,.85)>0 && skidChance(.85,.85)<skidChance(1,1));
});
test('skid motion has bounded displacement and yaw and returns exactly to centre', () => {
  const parked = {offset:0,lateralSpeed:0,yaw:0,deceleration:0};
  for (const side of [-1,1] as const) {
    assert.deepEqual(skidMotion({elapsed:0,side}),parked);
    assert.deepEqual(skidMotion({elapsed:SKID_DURATION,side}),parked);
    for (let i=1;i<100;i++) {
      const s=skidMotion({elapsed:i*SKID_DURATION/100,side});
      assert.ok(Math.abs(s.offset)<=.72 && Math.abs(s.yaw)<=.13 && s.deceleration>=0);
      // Passenger car lateral envelope remains inside the 3.75 m lane.
      assert.ok(Math.abs(s.offset)+.95*Math.cos(s.yaw)+2.325*Math.abs(Math.sin(s.yaw))<1.875);
    }
  }
});
test('seeded heavy traffic produces isolated skids, slows down and recovers; moderate rain does not skid', () => {
  const a=new Traffic(2026,false), b=new Traffic(2026,false), moderate=new Traffic(2026,false);
  let events=0, lastStart=-Infinity, activeId: string|undefined, completed=0, drift=false, hazards=false, braked=false;
  for(let tick=0;tick<60*150;tick++) {
    const player={progress:tick*STEP*20,offset:0,speed:20};
    a.step(player,1,{intensity:1,wetness:1}); b.step(player,1,{intensity:1,wetness:1});
    moderate.step(player,.75,{intensity:.45,wetness:.75});
    const cars=a.activeVehicles(), skids=cars.filter(v=>v.skid);
    assert.ok(cars.length<=MAX_TRAFFIC && skids.length<=1);
    assert.ok(!moderate.activeVehicles().some(v=>v.skid));
    if(tick%60===0) assert.deepEqual(cars,b.activeVehicles());
    const v=skids[0];
    if(v && !activeId) { events++; assert.ok(tick-lastStart >= (SKID_DURATION+SKID_COOLDOWN)/STEP-1); lastStart=tick; activeId=v.id; }
    if(v) {
      assert.equal(v.id,activeId); assert.equal(v.direction,1); assert.notEqual(v.kind,'truck'); assert.equal(v.change,undefined);
      assert.ok(v.speed>=0 && Math.abs(v.offset-laneOffset(v.direction,v.lane))<=.7200001);
      assert.ok(Number.isFinite(trafficPose(v,0).yaw));
      drift ||= Math.abs(v.offset-laneOffset(v.direction,v.lane))>.5;
      hazards ||= !!v.hazardOn; braked ||= v.braking;
    } else if(activeId) {
      const recovered=cars.find(v=>v.id===activeId);
      if(recovered) { assert.equal(recovered.offset,laneOffset(recovered.direction,recovered.lane)); assert.equal(recovered.hazardOn,false); completed++; }
      activeId=undefined;
    }
  }
  assert.ok(events>=2 && completed>=1 && drift && hazards && braked, JSON.stringify({events,completed,drift,hazards,braked}));
});

test('an active skid completes after weather clears with lane changing enabled', () => {
  const traffic=new Traffic(2026,true);
  let tick=0, id: string|undefined;
  const player=()=>({progress:tick*STEP*20,offset:0,speed:20});
  for(;tick<60*150;tick++) {
    traffic.step(player(),1,{intensity:1,wetness:1});
    const car=traffic.activeVehicles().find(v=>v.skid);
    if(car){id=car.id;break;}
  }
  assert.ok(id,'expected a skid in heavy rain');
  for(let i=0;i<Math.ceil(SKID_DURATION/STEP)+2;i++) {
    tick++; traffic.step(player(),0,{intensity:0,wetness:0});
    assert.ok(!traffic.activeVehicles().some(v=>v.skid && v.id!==id));
    const car=traffic.activeVehicles().find(v=>v.id===id);
    if(car?.skid) assert.equal(car.change,undefined);
  }
  const recovered=traffic.activeVehicles().find(v=>v.id===id);
  assert.ok(recovered); assert.equal(recovered.skid,undefined); assert.equal(recovered.hazardOn,false);
  assert.equal(recovered.offset,laneOffset(recovered.direction,recovered.lane));
});
