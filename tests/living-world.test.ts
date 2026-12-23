import {test} from 'node:test';
import assert from 'node:assert/strict';
import {architecturalDetails} from '../src/rendering/city-detail.ts';
import {AdaptiveCitySignals} from '../src/core/city-signals.ts';
import {mergeFraction} from '../src/traffic/city-traffic.ts';
import {localCommuterPose} from '../src/traffic/sidewalk-people.ts';
import {StationInterlocking} from '../src/core/rail-interlocking.ts';
import {TravelDriver,travelRoutes,airportGateRoutes,travelPose,travelRoutesNear} from '../src/core/travel-network.ts';
import {city} from '../src/core/city.ts';
import {cityStation} from '../src/core/city-station.ts';
import {stationHallPeople} from '../src/traffic/station-passengers.ts';
import {stationWalkAt,stationWalkWorld} from '../src/core/station-walking.ts';
import {driveDeck,initialDeckState,rampStep} from '../src/core/ferry-deck.ts';
import {weatherProfile,stormFlash} from '../src/core/weather.ts';
import {parseSave,type GameSave} from '../src/core/journey.ts';
import {RailOperator,mainRailLine} from '../src/core/rail-operator.ts';

test('0.4.78 diverse deterministic buildings',()=>{
 const boxes=Array.from({length:100},(_,i)=>({id:'facade:'+i,height:42,width:22,length:19}));
 assert.ok(boxes.some(b=>architecturalDetails(b).roofGarden));
 assert.ok(boxes.some(b=>architecturalDetails(b).shop));
 assert.deepEqual(architecturalDetails(boxes[0]),architecturalDetails(boxes[0]));
});
test('0.4.79 adaptive demand only affects the next signal cycle, with no conflicting greens',()=>{
 const s=new AdaptiveCitySignals(),offset=8,id=-40,time=300;
 const phases=Array.from({length:10},(_,i)=>s.phase(time+i,id,'x',offset));
 s.observe(time,[{id,offset,x:20,progress:0}]);
 assert.deepEqual(Array.from({length:10},(_,i)=>s.phase(time+i,id,'x',offset)),phases);
 for(let t=time;t<time+104;t+=.25)assert.ok(!(s.phase(t,id,'x',offset)==='green'&&s.phase(t,id,'progress',offset)==='green'));
 assert.equal(mergeFraction(0),0);assert.equal(mergeFraction(20),1);assert.equal(mergeFraction(10),.5);
});
test('0.4.81 commuter local path is continuous, waits and returns',()=>{
 const path=[{x:0,progress:0},{x:0,progress:20},{x:10,progress:20}];
 let prev=localCommuterPose(path,[20,10],30,0,1.2,0);
 for(let t=.05;t<125;t+=.05){const p=localCommuterPose(path,[20,10],30,t,1.2,0);assert.ok(Math.hypot(p.x-prev.x,p.progress-prev.progress)<.061);prev=p;}
});
test('0.4.82 exclusive blocks and selectable platform can be restored',()=>{
 const i=new StationInterlocking();assert.ok(i.reserve('local',['approach','platform-2']));assert.ok(!i.reserve('other',['approach']));assert.ok(i.reserve('express',['through']));i.release('local');assert.ok(i.reserve('other',['approach']));
 const r=travelRoutes(0).find(r=>r.kind==='regional-rail'&&r.bypass)!;
 const d=new TravelDriver(r);assert.ok(d.selectPlatform(2));assert.equal(d.platform,2);
 const state=d.snapshot(),other=new TravelDriver(r);assert.ok(other.restore(state));assert.equal(other.platform,2);
 d.selectPlatform(1);
});
test('0.4.83 hall visitors stay on walkable floor',()=>{
 const s=cityStation(city(0,1)),world=stationWalkWorld(s),people=stationHallPeople(s,5,720);
 assert.ok(people.length>0);
 for(const p of people)assert.ok(stationWalkAt(world,{...p,y:0,pitch:0}));
});
test('0.4.84 gate B service follows a speed-limited flight path',()=>{
 const r=airportGateRoutes(0)[0];assert.ok(travelRoutesNear(r.stops[0].progress).some(o=>o.id===r.id));assert.match(r.stops[0].name,/Gate B/);
 const phases=new Set<string>();for(let t=0;t<310;t+=.5){const p=travelPose(r,t);assert.ok(p.speed<=75.01);if(p.flightPhase)phases.add(p.flightPhase);}
 assert.ok(phases.has('climb'));assert.ok(phases.has('cruise'));assert.ok(phases.has('landing'));
});
test('0.4.85 deck clamps movement and ramp requires drive gear',()=>{
 const input={gear:'D',throttle:1,brake:0,steer:0,running:true,parkingBrake:false};
 let state=initialDeckState();for(let i=0;i<200;i++)state=driveDeck(state,input,true,.1);
 assert.ok(state.along>4&&state.along<=9.01);
 assert.equal(driveDeck(state,input,false,.1).speed,0);
 assert.equal(rampStep(.2,8,{...input,gear:'P'},.1),.2);assert.ok(rampStep(.2,8,input,.1)>.2);
});
test('0.4.86 fog, snow and storm affect rendering and road grip',()=>{
 const dry=weatherProfile({daylight:'day',precipitation:'clear'}),snow=weatherProfile({daylight:'day',precipitation:'clear',climate:'snow'}),fog=weatherProfile({daylight:'day',precipitation:'clear',climate:'fog'});
 assert.ok(snow.grip<dry.grip&&snow.snow!>0);assert.ok(fog.fogFar<dry.fogFar);
 assert.ok(stormFlash(0)>0);assert.equal(stormFlash(10),0);
});
test('0.4.87 old saves migrate and manual train snapshots restore safely',()=>{
 const d=new RailOperator(mainRailLine());const saved=d.snapshot();
 const state:GameSave={schema:1,version:'0.4.87',mode:'rail',car:{x:4,progress:100,y:.75,yaw:0,kind:'car',fuel:30,health:90,temperature:85,distance:250,doubleDecker:false,articulated:false},time:20,tripCount:3,walk:d.camera(),railOperator:saved};
 assert.deepEqual(parseSave(JSON.stringify(state)),state);
 assert.ok(parseSave(JSON.stringify({...state,version:'0.4.77'})));
 assert.equal(parseSave(JSON.stringify({...state,railOperator:{...saved,x:1e10}})),undefined);
 assert.ok(new RailOperator(d.line).restore(saved));
});
test('0.4.87 resumes regional bus direction and schedule',async()=>{
 const {BusService}=await import('../src/core/transit.ts');
 const a=new BusService(0),saved={...a.saveProgress(),direction:-1 as const,index:1,elapsed:100,tripStart:30,transported:4,riders:[{id:'rider1',destination:2,color:0x445566}]};
 const b=new BusService(saved.region);b.resumeProgress(saved);assert.equal(b.direction,-1);assert.equal(b.index,1);assert.equal(b.scheduled,30+150+360);assert.deepEqual(b.riders,saved.riders);
});
test('parked controls are optional in old saves and require boolean values in new saves',()=>{
 const state:GameSave={schema:1,version:'0.4.87',mode:'car',car:{x:4,progress:100,y:.75,yaw:0,kind:'car',fuel:30,health:90,temperature:85,distance:250,doubleDecker:false,articulated:false},time:20,tripCount:3};
 assert.deepEqual(parseSave(JSON.stringify(state)),state);
 const secured={...state,car:{...state.car,engineRunning:false,parkingBrake:true}};
 assert.deepEqual(parseSave(JSON.stringify(secured)),secured);
 for(const key of ['engineRunning','parkingBrake']){
   assert.equal(parseSave(JSON.stringify({...state,car:{...state.car,[key]:'false'}})),undefined);
 }
});
