import { ruralLocalOffset,ruralPassingAllowed,ruralPaved,ruralWorldX,RURAL_LOCAL_MARGIN } from "../src/core/rural-road.ts";
import { roadOffset } from "../src/core/driving.ts";
import { VEHICLE_LENGTH } from "../src/traffic/vehicle-types.ts";
import { ruralTrafficWarning } from "../src/traffic/rural-warning.ts";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruralRoute,ruralAt,ruralRoutes,ruralBands,ruralCenter,ruralDrivingOffset,ruralOpening,ruralSpeedLimit,ruralSignalPhase,ruralSignalStops,ruralBoxes,ROUND_INNER,RURAL_INTERVAL } from '../src/core/rural-road.ts';
import { roadSurface,outsideRecoveryBounds,junction } from '../src/core/road-network.ts';
import { guardrailSpans,ROAD_SAMPLE } from '../src/core/guardrails.ts';
import { RuralTraffic } from '../src/traffic/rural-traffic.ts';
import type { TrafficVehicle } from '../src/traffic/traffic.ts';
const car:TrafficVehicle={id:'rural-test',kind:'sedan',direction:1,lane:0,progress:0,offset:3.75,speed:15,color:0xabcdef,profile:{desiredSpeed:24,acceleration:2,comfortableBraking:2.5,headway:1.5,minimumGap:2,emergencyBraking:7},acceleration:0,braking:false};

test('rural bypasses are deterministic, repeat between service areas and connect to both motorway ramps',()=>{
 for(let id=-10;id<=10;id++){const r=ruralRoute(id);assert.deepEqual(ruralAt(r.exit),r);assert.deepEqual(ruralAt(r.merge),r);assert.equal(ruralAt(r.exit-1),undefined);assert.equal(ruralAt(r.merge+1),undefined);assert.ok(junction(id).merge<r.exit&&r.merge<junction(id+1).exit);assert.equal(ruralRoute(id+1).exit-r.exit,RURAL_INTERVAL);assert.equal(ruralDrivingOffset(r.exit,r),3.75);assert.equal(ruralDrivingOffset(r.merge,r),3.75);assert.deepEqual(ruralRoutes(r.exit,r.merge),[r]);}
});
test('full rural driving path is paved and clear of motorway rails across 21 routes',()=>{
 for(let id=-10;id<=10;id++){const r=ruralRoute(id);for(let p=r.exit;p<=r.merge;p+=1){const o=ruralDrivingOffset(p,r);assert.notEqual(roadSurface(p,o),'grass',`${id} ${p}`);assert.equal(outsideRecoveryBounds(p,o),false);if(p%ROAD_SAMPLE===0)assert.ok(guardrailSpans(p/ROAD_SAMPLE).every(g=>Math.abs(g.left-o)>1.1));}assert.equal(ruralOpening(r.exit),true);assert.equal(ruralOpening(r.exit+500),false);}
});
test('roundabout has a non-paved island and two continuous paved sides',()=>{
 const r=ruralRoute(0),p=r.roundabout!,c=ruralCenter(p,r),[left,right]=ruralBands(p,r);assert.equal(roadSurface(p,c),'grass');assert.equal(left[1],c-ROUND_INNER);assert.equal(right[0],c+ROUND_INNER);assert.equal(roadSurface(p,c+13),'rural');assert.equal(roadSurface(p,c-13),'rural');assert.equal(ruralSpeedLimit(p,r),30);assert.equal(ruralSpeedLimit(r.village,r),50);assert.equal(ruralSpeedLimit(r.exit+700,r),100);
 assert.ok(ruralBoxes(r).some(b=>b.id.endsWith('island')&&b.solid));assert.equal(ruralRoute(1).roundabout,undefined);assert.equal(ruralRoute(2).signal,undefined);
});
test('traffic lights cycle through green, amber, red and red-amber',()=>{
 assert.equal(ruralSignalPhase(0,0),'green');assert.equal(ruralSignalPhase(23,0),'amber');assert.equal(ruralSignalPhase(26,0),'red');assert.equal(ruralSignalPhase(44,0),'red-amber');assert.equal(ruralSignalPhase(46,0),'green');assert.equal(ruralSignalStops('green'),false);assert.equal(ruralSignalStops('red'),true);
});
test('rural traffic transfers motorway cars, stops at a red light and merges with stable identity',()=>{
 const r=ruralRoute(0),traffic=new RuralTraffic();let time=0,p=r.exit,passed=false,stopped=false,merge:TrafficVehicle|undefined;
 let result=traffic.step(undefined,[{...car,progress:p}],time,0,p);assert.ok(result.taken.has(car.id));
 for(let i=0;i<60*450;i++){const v=traffic.vehicles[0];if(!v)break;p=v.progress;time+=1/60;
  // Hold red while approaching the crossing, then release it.
  const atSignal=p>r.signal!-120&&p<r.signal!;
  const clock=p<r.exit+480?30:atSignal&&!stopped?30:1;
  result=traffic.step(undefined,[],clock,0,p);
  const now=traffic.vehicles[0];if(now&&atSignal&&!stopped&&now.speed<.1){assert.ok(now.progress+2.325<=r.signal!-8+1e-6);stopped=true;}
  if(now&&now.progress>r.signal!)passed=true;
  if(result.merged.length){merge=result.merged[0];break;}
 }
 assert.ok(stopped,'stopped for red');assert.ok(passed,'continued on green');assert.equal(merge?.id,car.id);assert.equal(merge?.offset,3.75);assert.equal(traffic.vehicles.length,0);
});

test('both rural lanes and the full tractor footprint fit the road through all sampled roundabouts',()=>{
 for(let id=-10;id<=10;id++){
  const r=ruralRoute(id);
  for(let p=r.exit+RURAL_LOCAL_MARGIN;p<=r.merge-RURAL_LOCAL_MARGIN;p+=.5){
   for(const d of [-1,1] as const){
    const offset=ruralLocalOffset(p,r,d),x=ruralWorldX(p,offset);
    const yaw=-Math.atan2(ruralWorldX(p+.1,ruralLocalOffset(p+.1,r,d))-ruralWorldX(p-.1,ruralLocalOffset(p-.1,r,d)),.2)+(d===-1?Math.PI:0);
    for(const u of [-1.25,1.25])for(const v of [-2.4,2.4]){
     const q=p+u*Math.sin(yaw)-v*Math.cos(yaw),X=x+u*Math.cos(yaw)+v*Math.sin(yaw);
     assert.ok(ruralPaved(q,roadOffset(X,q)),`${id} ${p} ${d}`);
    }
    assert.ok(d*(offset-ruralCenter(p,r))>0);
   }
  }
 }
});
test('local opposing cars and tractors spawn only on the country road and have bounded identities',()=>{
 const r=ruralRoute(0),t=new RuralTraffic(),p=r.exit+650;
 t.step({progress:p,offset:0,speed:20},[],0,0,p);assert.equal(t.vehicles.length,0);
 const player={progress:p,offset:ruralLocalOffset(p,r,1),speed:20};
 t.step(player,[],0,0,p);
 const tractor=t.vehicles.find(v=>v.kind==='tractor'),opposite=t.vehicles.find(v=>v.direction===-1);
 assert.ok(tractor);assert.ok(opposite);assert.equal(t.transferCount,0);assert.ok(tractor.speed<=32/3.6);
 assert.ok(Math.abs(opposite.poseYaw!-Math.PI)<.5);
 for(let i=1;i<60*180;i++){
  const progress=Math.min(r.merge-600,p+i/60*10),q={progress,offset:ruralLocalOffset(progress,r,1),speed:10};
  const result=t.step(q,[],i/60,0,progress);
  assert.equal(result.merged.length,0);assert.ok(t.vehicles.length<=4);
  for(const v of t.vehicles){assert.ok(v.progress>=r.exit+RURAL_LOCAL_MARGIN&&v.progress<=r.merge-RURAL_LOCAL_MARGIN);assert.ok(v.kind!=='tractor'||v.speed<=32/3.6+1e-8);}
 }
});
test('opposing traffic stops on the correct approach to a red light, then continues',()=>{
 const r=ruralRoute(0),t=new RuralTraffic(),p=r.signal!-300,player={progress:p,offset:ruralLocalOffset(p,r,1),speed:0};
 t.step(player,[],30,0,p);const id=t.vehicles.find(v=>v.direction===-1)!.id;
 let stopped=false;
 for(let i=0;i<60*90;i++){
  t.step(player,[],30,0,p);const v=t.vehicles.find(v=>v.id===id)!;
  assert.ok(v.progress-VEHICLE_LENGTH[v.kind]/2>=r.signal!+8-1e-7);
  if(v.speed<.1){stopped=true;break;}
 }
 assert.ok(stopped);
 for(let i=0;i<60*30;i++)t.step(player,[],1,0,p);
 const v=t.vehicles.find(v=>v.id===id);assert.ok(v&&v.progress<r.signal!);
});
test('opposing drivers brake for a player occupying their lane but not the other lane',()=>{
 const r=ruralRoute(1),p=r.exit+700,run=(side:1|-1)=>{
  const t=new RuralTraffic();const player={progress:p,offset:ruralLocalOffset(p,r,side),speed:0};
  t.step(player,[],1,0,p);const id=t.vehicles.find(v=>v.direction===-1)!.id;
  let passed=false,stopped=false;
  for(let i=0;i<60*70;i++){t.step(player,[],1,0,p);const v=t.vehicles.find(v=>v.id===id);if(!v)break;if(v.progress<p-10){passed=true;break;}if(v.progress-p<15&&v.speed<.1){assert.ok(v.progress-p>=VEHICLE_LENGTH[v.kind]/2+2.3);stopped=true;break;}}
  return {passed,stopped};
 };
 assert.equal(run(-1).stopped,true);assert.equal(run(1).passed,true);
});
test('passing advisories match centre markings and only warn of approaching rural traffic',()=>{
 const r=ruralRoute(0),p=r.exit+700;
 assert.equal(ruralPassingAllowed(p,r),true);assert.equal(ruralPassingAllowed(r.village,r),false);assert.equal(ruralPassingAllowed(r.roundabout!,r),false);assert.equal(ruralPassingAllowed(r.exit+50,r),false);
 const opposing={...car,direction:-1 as const,progress:p+100,offset:ruralLocalOffset(p+100,r,-1)};
 const tractor={...car,kind:'tractor' as const,progress:p+55,offset:ruralLocalOffset(p+55,r,1)};
 assert.match(ruralTrafficWarning(p,ruralLocalOffset(p,r,-1),1,r,[opposing,tractor])!,/^ONCOMING · 100 m/);
 assert.match(ruralTrafficWarning(p,ruralLocalOffset(p,r,1),1,r,[opposing,tractor])!,/^TRACTOR · 55 m/);
 assert.equal(ruralTrafficWarning(p,ruralLocalOffset(p,r,1),1,r,[opposing]),undefined);
});

test('forward motorway visitors queue safely behind tractors on the rural route',()=>{
 const r=ruralRoute(1),t=new RuralTraffic();let p=r.exit,clock=0;
 assert.ok(t.step(undefined,[{...car,progress:p}],clock,0,p).taken.has(car.id));
 let caught=false;
 for(let i=0;i<60*150;i++){
  const follower=t.vehicles.find(v=>v.id===car.id);if(!follower)break;p=follower.progress;clock+=1/60;
  // Keep the observer on the other side so it doesn't become the forward leader.
  const player=p>=r.exit+RURAL_LOCAL_MARGIN?{progress:p,offset:ruralLocalOffset(p,r,-1),speed:0}:undefined;
  t.step(player,[],clock,0,p);
  const v=t.vehicles.find(v=>v.id===car.id), tractor=t.vehicles.find(v=>v.kind==='tractor');
  if(v&&tractor&&tractor.progress>v.progress){const gap=tractor.progress-v.progress-(VEHICLE_LENGTH.tractor+VEHICLE_LENGTH.sedan)/2;assert.ok(gap>=1.99);if(gap<30&&v.speed<11)caught=true;}
 }
 assert.ok(caught,'forward car caught up to a tractor and matched its speed');
});


test('a transferred motorway car stops before a red interchange signal and continues on green',()=>{
 const r=ruralRoute(0),traffic=new RuralTraffic();let p=r.exit,stopped=false,passed=false;
 traffic.step(undefined,[{...car,progress:p}],0,0,p);
 for(let i=0;i<60*150;i++){
  const v=traffic.vehicles[0];assert.ok(v);p=v.progress;
  traffic.step(undefined,[],stopped?30:0,0,p);
  const now=traffic.vehicles[0];assert.ok(now);
  if(!stopped&&now.progress>r.exit+450&&now.speed<.1){assert.ok(now.progress+2.325<r.exit+480-8);stopped=true;}
  if(now.progress>r.exit+500){passed=true;break;}
 }
 assert.ok(stopped);assert.ok(passed);
});
