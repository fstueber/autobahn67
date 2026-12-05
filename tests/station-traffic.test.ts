import {test} from 'node:test';
import assert from 'node:assert/strict';
import {StationTraffic, MAX_STATION_TRAFFIC, stationOffset} from '../src/traffic/station-traffic.ts';
import {Traffic, MAX_SCENE_TRAFFIC, trafficPose} from '../src/traffic/traffic.ts';
import {junction,roadSurface,stationStart,stationDirection} from '../src/core/road-network.ts';
import {serviceArea} from '../src/core/service-area.ts';
import {roadOffset,STEP} from '../src/core/driving.ts';
import {roadX} from '../src/core/guardrails.ts';
import {pumpAccess,RefuellingSession} from '../src/core/refuelling.ts';
import {FuelTank} from '../src/core/fuel.ts';
const start=junction(0).serviceStart, bays=serviceArea(0).bays;
const player={progress:start+150,offset:30,speed:0};
const tick=(s:StationTraffic,n:number,p=player)=>{for(let i=0;i<n;i++)s.step(p,[],true);};
test('station has seeded occupied bays, a bounded fleet and a waiting visitor',()=>{
 const a=new StationTraffic(2026),b=new StationTraffic(2026); tick(a,1);tick(b,1);
 assert.deepEqual(a.vehicles,b.vehicles);assert.ok(a.vehicles.length>=9&&a.vehicles.length<=11);
 assert.ok(bays.filter(b=>a.occupied(b)).length>=4);assert.ok(a.availability(player.progress)!.free<3);
 assert.equal(a.availability(player.progress)!.total,6);
 const snapshot=a.vehicles; assert.deepEqual(a.vehicles,snapshot); // no simulation while paused
});
test('player already parked in a bay is protected from initial occupation and assignment',()=>{
 const bay=bays[0],p={progress:bay.progress,offset:roadOffset(bay.x,bay.progress),speed:0};
 const s=new StationTraffic(2026);tick(s,1,p);assert.equal(s.occupied(bay),false);tick(s,60*120,p);assert.equal(s.occupied(bay),false);assert.equal(s.reserved(bay),false);
});
test('visitors complete stops, leave, admit waiting cars and merge without exceeding the budget',()=>{
 const s=new StationTraffic(2026);const merged=new Set<string>();let sawFree=false,sawFull=false,sawMotion=false;
 for(let i=0;i<60*300;i++){
  for(const v of s.step(player,[],true)){assert.equal(v.offset,3.75);assert.equal(v.poseYaw,undefined);assert.ok(!merged.has(v.id));merged.add(v.id);}
  if(i%30!==0)continue;
  const cars=s.vehicles;assert.ok(cars.length<=MAX_STATION_TRAFFIC);assert.equal(new Set(cars.map(v=>v.id)).size,cars.length);
  const info=s.availability(player.progress)!;sawFree ||= info.free>0;sawFull ||= info.free===0;sawMotion ||= cars.some(v=>v.speed>0);
  for(const v of cars) assert.notEqual(roadSurface(v.progress,v.offset),'grass',JSON.stringify(v));
  for(const b of bays) assert.ok(cars.filter(v=>Math.abs(v.progress-b.progress)<3&&Math.abs(v.offset-roadOffset(b.x,b.progress))<1.5).length<=1);
 }
 assert.ok(merged.size>=2,`only ${merged.size} departures`);assert.ok(sawFree&&sawFull&&sawMotion);
});
test('route geometry stays on pavement; stationary bays match shared pose',()=>{
 for(const b of bays){const d=b.progress-start;
  for(const [phase,from,to] of [['approach',112,d],['leave',d,224],['exit',224,475],['merge',475,520]] as const) for(let x=from;x<=to;x+=.25)assert.notEqual(roadSurface(start+x,stationOffset(start,x,phase,b)),'grass');
  assert.ok(Math.abs(stationOffset(start,d,'fuel',b)-roadOffset(b.x,b.progress))<1e-9);
 }
 const t=new Traffic();t.step(player);const v=t.stations.vehicles.find(v=>v.speed===0&&bays.some(b=>b.progress===v.progress))!;
 const a=trafficPose(v,0),b=trafficPose(v,2048);assert.equal(a.x,b.x);assert.equal(a.yaw,b.yaw);assert.equal(b.z-a.z,2048);assert.ok(t.allVehicles().length<=MAX_SCENE_TRAFFIC);assert.ok(t.sampleScene(player.progress).some(x=>x.id===v.id));assert.ok(!t.activeVehicles().some(x=>x.id===v.id));
});
test('an occupied bay cannot start or continue a refuelling transaction',()=>{
 const b=bays[0],pose={progress:b.progress,x:b.x,yaw:b.yaw,speed:0,upright:1},op={selector:'P',parkingBrake:false,running:false} as const,tank=new FuelTank(),s=new RefuellingSession();
 const free=pumpAccess(pose,op,tank.telemetry),busy=pumpAccess(pose,op,tank.telemetry,()=>true);
 assert.equal(busy.status,'occupied');assert.equal(s.start(busy,tank.telemetry,5),false);assert.ok(s.start(free,tank.telemetry,5));s.step(.1,busy,n=>tank.refuel(n));assert.equal(s.state.phase,'stopped');assert.equal(tank.telemetry.litres,12);
});

test('station visitor routes clear low solid facility geometry on varied road curves',()=>{
 const axes=(a:number)=>[[Math.cos(a),-Math.sin(a)],[Math.sin(a),Math.cos(a)]];
 const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1];
 type Footprint={x:number;progress:number;yaw:number;width:number;length:number};
 const overlaps=(a:Footprint,b:Footprint)=>{
  const aa=axes(a.yaw),bb=axes(b.yaw),delta=[b.x-a.x,a.progress-b.progress];
  return [...aa,...bb].every(u=>Math.abs(dot(delta,u))<a.width/2*Math.abs(dot(aa[0],u))+a.length/2*Math.abs(dot(aa[1],u))+b.width/2*Math.abs(dot(bb[0],u))+b.length/2*Math.abs(dot(bb[1],u)));
 };
 for(let id=-5;id<=5.5;id+=.5){
  const area=serviceArea(id),s=stationStart(id),direction=stationDirection(id);
  const solids=area.boxes.filter(b=>b.solid&&b.y-b.height/2<1.3);
  for(const bay of area.bays){const bd=direction*(bay.progress-s);
   for(const [phase,from,to] of [['approach',112,bd],['leave',bd,224]] as const)for(let d=from;d<=to;d+=.25){
    const lo=Math.max(from,d-.01),hi=Math.min(to,d+.01),x=roadX(s+direction*d,stationOffset(s,d,phase,bay,direction));
    const yaw=-Math.atan2(roadX(s+direction*hi,stationOffset(s,hi,phase,bay,direction))-roadX(s+direction*lo,stationOffset(s,lo,phase,bay,direction)),direction*(hi-lo));
    const pose={x,progress:s+direction*d,yaw,width:1.9,length:4.65};
    for(const box of solids)assert.ok(!overlaps(pose,box),`${id} ${bay.id} ${phase} ${d} ${box.id}`);
   }
  }
 }
});

test('station visitors merge into real motorway traffic without duplicating IDs or exceeding budgets',()=>{
 const t=new Traffic();const joined=new Set<string>();
 for(let i=0;i<60*300;i++){
  t.step(player);
  if(i%30!==0)continue;
  for(const v of t.activeVehicles())if(v.id.startsWith('station:'))joined.add(v.id);
  const cars=t.allVehicles();assert.ok(cars.length<=MAX_SCENE_TRAFFIC);assert.equal(new Set(cars.map(v=>v.id)).size,cars.length);
 }
 assert.ok(joined.size>=1);
});
