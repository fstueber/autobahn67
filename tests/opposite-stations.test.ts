import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OPPOSITE_CENTER, LANE_WIDTH, roadOffset, STEP } from '../src/core/driving.ts';
import { junction, stationStart, stationProgress, stationAt, stationWorldOffset, oppositeServiceSection, oppositeServicePavedLeft, oppositeOuterRailOffset, oppositeNetworkSigns, roadSurface, outsideRecoveryBounds } from '../src/core/road-network.ts';
import { roadX, guardrailSpans, ROAD_SAMPLE, GUARDRAIL_OFFSETS } from '../src/core/guardrails.ts';
import { fuelBayAt, repairBayAt, serviceArea } from '../src/core/service-area.ts';
import { kioskPoint, insideKiosk } from '../src/core/kiosk.ts';
import { walkClear, walkObstacles, walkRoute, walkSegment, canExitCar } from '../src/core/walking.ts';
import { StationTraffic, stationOffset, MAX_STATION_TRAFFIC } from '../src/traffic/station-traffic.ts';
import { Traffic, MAX_SCENE_TRAFFIC, VEHICLE_LENGTH, VEHICLE_WIDTH } from '../src/traffic/traffic.ts';
import { visitDestinations, visitRoute } from '../src/traffic/station-visits.ts';

const offset=(id:number,o:number)=>stationWorldOffset(id,o);
const point=(id:number,d:number,o:number)=>{const progress=stationProgress(id,d);return {progress,x:roadX(progress,offset(id,o))};};

test('opposite stations repeat on the correct side with continuous paved ramps, forecourt and rail openings',()=>{
  for(let i=-20;i<=20;i++){
    const id=i+.5,j=junction(i);
    assert.equal(stationStart(id),j.serviceEnd);
    for(let d=-200;d<=520;d+=4){
      const p=stationProgress(id,d),section=oppositeServiceSection(p)!;
      assert.notEqual(roadSurface(p,section.center),'grass');
      assert.ok(!outsideRecoveryBounds(p,section.center));
      assert.equal(roadSurface(p,0),'motorway');assert.equal(roadSurface(p,OPPOSITE_CENTER),'opposite');
      const spans=guardrailSpans(p/ROAD_SAMPLE);
      assert.ok(spans.some(r=>r.left===oppositeOuterRailOffset(p)));
      if(d===-128||d===448)assert.ok(!spans.some(r=>r.left===GUARDRAIL_OFFSETS[2]));
    }
    const p=stationProgress(id,160);assert.equal(oppositeServicePavedLeft(p),offset(id,74));
    assert.equal(stationAt(p,offset(id,60)),id);assert.equal(roadSurface(p,offset(id,60)),'service');
    assert.ok(outsideRecoveryBounds(p,offset(id,85)));
    const signs=oppositeNetworkSigns(j.exit-1,j.merge+201);assert.equal(signs.length,4);
    assert.ok(signs.every(s=>s.direction===-1&&s.offset<OPPOSITE_CENTER));
    assert.equal(signs.find(s=>s.kind==='exit')!.progress,j.merge+200);
  }
});
test('opposite bays and kiosk support the same service and walking interactions without sharing IDs',()=>{
  for(const id of [-3.5,.5,7.5]){
    const area=serviceArea(id);assert.equal(area.bays.length,6);assert.equal(area.repairBays.length,2);
    assert.equal(area.carParking.length,6);assert.equal(area.truckParking.length,2);
    for(const b of area.bays)assert.equal(fuelBayAt(b.progress,b.x)?.id,b.id);
    for(const b of area.repairBays)assert.equal(repairBayAt(b.progress,b.x)?.id,b.id);
    const start=point(id,150,60),end=kioskPoint(id,0,0),obstacles=walkObstacles(area.boxes);
    assert.ok(insideKiosk(id,end));assert.ok(walkClear(id,end,obstacles));
    assert.ok(canExitCar(start,0,1,{selector:'P',parkingBrake:false,running:false}));
    const path=walkRoute(id,start,end,obstacles);assert.ok(path,`walk path ${id}`);
    assert.ok(path.every((p,i)=>!i||walkSegment(id,path[i-1],p,obstacles)));
    assert.ok(!walkClear(Math.floor(id),end,obstacles));
  }
});
test('reverse fuel approaches, departures and all facility visitor paths remain paved',()=>{
  for(let i=-5;i<=5;i++){
    const id=i+.5,area=serviceArea(id),s=stationStart(id);
    for(const b of area.bays){const bd=s-b.progress;
      for(const [phase,from,to] of [['approach',112,bd],['leave',bd,224],['exit',224,475],['merge',475,520]] as const){
        for(let d=from;d<=to;d+=.25)assert.notEqual(roadSurface(s-d,stationOffset(s,d,phase,b,-1)),'grass');
      }
    }
    for(const v of visitDestinations(area))for(const leaving of [false,true]){
      const route=visitRoute(s,v,leaving);
      assert.ok(route.every((p,i)=>!i||p.distance>route[i-1].distance));
      for(const p of route){const x=roadX(p.progress,p.offset);
        for(const dx of [-VEHICLE_WIDTH[v.vehicle]/2,VEHICLE_WIDTH[v.vehicle]/2])for(const dz of [-VEHICLE_LENGTH[v.vehicle]/2,VEHICLE_LENGTH[v.vehicle]/2]){
          const wx=x+Math.cos(p.yaw)*dx+Math.sin(p.yaw)*dz,pr=p.progress+Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz;
          assert.notEqual(roadSurface(pr,roadOffset(wx,pr)),'grass',`${id} ${v.kind} ${leaving} ${p.progress}`);
        }
      }
    }
  }
});
test('opposite visitors compete for bays and safely merge in the decreasing-progress direction',()=>{
  const id=.5,area=serviceArea(id),s=stationStart(id),p={progress:s-150,offset:OPPOSITE_CENTER,speed:0,viewDirection:-1 as const};
  const simulation=new StationTraffic(2026,-1);const merged=new Set<string>();let moving=false;
  for(let i=0;i<Math.round(300/STEP);i++){
    for(const v of simulation.step(p,[],true)){assert.equal(v.direction,-1);assert.equal(v.offset,OPPOSITE_CENTER-LANE_WIDTH);assert.equal(v.poseYaw,undefined);assert.ok(!merged.has(v.id));merged.add(v.id);}
    if(i%60===0){assert.ok(simulation.vehicles.length<=MAX_STATION_TRAFFIC);assert.ok(simulation.vehicles.every(v=>v.direction===-1&&roadSurface(v.progress,v.offset)!=='grass'));moving ||=simulation.vehicles.some(v=>v.speed>0);}
  }
  assert.ok(moving&&merged.size>=2,`departures ${merged.size}`);
  const bay=area.bays[0],player={...p,progress:bay.progress,offset:roadOffset(bay.x,bay.progress)};
  const occupied=new StationTraffic(2026,-1);occupied.step(player,[],true);assert.ok(!occupied.occupied(bay));
  assert.ok(occupied.availability(player.progress));
});
test('both station populations coexist with unique identities and the shared scene budget',()=>{
  const t=new Traffic();t.step({progress:1160,offset:OPPOSITE_CENTER,speed:-10,viewDirection:-1});
  assert.ok(t.stations.vehicles.length>0&&t.oppositeStations.vehicles.length>0);
  assert.ok(t.allVehicles().length<=MAX_SCENE_TRAFFIC);assert.equal(new Set(t.allVehicles().map(v=>v.id)).size,t.allVehicles().length);
  assert.ok(t.sampleScene(1160).some(v=>v.id.startsWith('station:0.5:')));
});


test('opposite station departures enter the real motorway fleet without duplicate identities',()=>{
  const t=new Traffic(),joined=new Set<string>();
  for(let i=0;i<60*360;i++){
    t.step({progress:1160,offset:OPPOSITE_CENTER,speed:0,viewDirection:-1});
    if(i%30!==0)continue;
    for(const v of t.activeVehicles())if(v.id.startsWith('station:0.5:')){assert.equal(v.direction,-1);joined.add(v.id);}
    const vehicles=t.allVehicles();assert.ok(vehicles.length<=MAX_SCENE_TRAFFIC);
    assert.equal(new Set(vehicles.map(v=>v.id)).size,vehicles.length);
  }
  assert.ok(joined.size>0);
});
