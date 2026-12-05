import test from 'node:test';
import assert from 'node:assert/strict';
import { LANE_WIDTH, OPPOSITE_CENTER, roadOffset } from '../src/core/driving.ts';
import { CHUNK_LENGTH } from '../src/core/scenery.ts';
import { roadX, guardrailSpans, ROAD_SAMPLE } from '../src/core/guardrails.ts';
import { roadSurface, junctionAt } from '../src/core/road-network.ts';
import { interchangeAt } from '../src/core/interchange.ts';
import { ruralAt, ruralBands } from '../src/core/rural-road.ts';
import { motorwayLimit, speedLimitAt, regulationSigns } from '../src/core/regulations.ts';
import { rainSheltered, rainSheltersNear, roofBlocksStreak } from '../src/core/rain-shelter.ts';
import { motorwayTunnel, tunnelAt, tunnelsNear, tunnelBore, tunnelWetnessFactor, tunnelChunkIndices, TUNNEL_LENGTH, TUNNEL_CLEARANCE, TUNNEL_ROOF, TUNNEL_LEFT, TUNNEL_RIGHT, TUNNEL_MEDIAN } from '../src/core/tunnel.ts';
import { tunnelMesh } from '../src/core/tunnel-geometry.ts';
import { Traffic } from '../src/traffic/traffic.ts';

test('tunnel layout is chunk-aligned, does not overlap ramps and preserves all motorway lanes',()=>{
  for(let id=-20;id<=20;id++){
    const t=motorwayTunnel(id);
    assert.ok(t.start%CHUNK_LENGTH===0);assert.equal(t.end-t.start,TUNNEL_LENGTH);
    assert.equal(tunnelAt(t.start-1),undefined);assert.deepEqual(tunnelAt(t.start),t);assert.equal(tunnelAt(t.end),undefined);
    assert.deepEqual(tunnelsNear(t.start,t.end),[t]);assert.deepEqual(tunnelsNear(t.end,t.end+1),[]);
    for(let p=t.start;p<t.end;p+=ROAD_SAMPLE){
      assert.equal(junctionAt(p),undefined);assert.equal(interchangeAt(p),undefined);
      assert.equal(guardrailSpans(p/ROAD_SAMPLE).length,3);
      const r=ruralAt(p);assert.ok(r);assert.ok(ruralBands(p,r)[0][0]>TUNNEL_RIGHT+12);
      for(const d of [1,-1] as const)for(const lane of [-1,0,1]){
        const offset=(d===1?0:OPPOSITE_CENTER)+LANE_WIDTH*lane;
        assert.equal(tunnelBore(p,offset),d);assert.equal(roadSurface(p,offset),d===1?'motorway':'opposite');
      }
    }
  }
});
test('closed shell mesh leaves both portals open and preserves exact chunk and origin alignment',()=>{
  for(const id of [-20,0,20]){
    const t=motorwayTunnel(id),a=t.start,b=a+CHUNK_LENGTH,c=b+CHUNK_LENGTH;
    const mesh=tunnelMesh(a,b,a),next=tunnelMesh(b,c,b),shifted=tunnelMesh(a,b,a+2048);
    assert.ok(mesh.vertices.length>0&&mesh.indices.length>0);
    assert.deepEqual(mesh.indices,shifted.indices);
    for(let i=0;i<mesh.vertices.length;i+=3){
      assert.ok(Number.isFinite(mesh.vertices[i]));assert.equal(mesh.vertices[i],shifted.vertices[i]);
      assert.equal(mesh.vertices[i+1],shifted.vertices[i+1]);assert.equal(shifted.vertices[i+2]-mesh.vertices[i+2],2048);
    }
    const section=(vertices:Float32Array,z:number)=>Array.from({length:vertices.length/3},(_,i)=>i*3).filter(i=>vertices[i+2]===z).map(i=>[vertices[i],vertices[i+1]]);
    assert.deepEqual(section(mesh.vertices,-CHUNK_LENGTH),section(next.vertices,0));
    // Any triangle below the ceiling spans only a wall, not a lane or the entrance.
    for(let i=0;i<mesh.indices.length;i+=3){
      const v=[0,1,2].map(j=>mesh.indices[i+j]*3);
      assert.ok(v.every(j=>j+2<mesh.vertices.length));
      if(v.every(j=>mesh.vertices[j+1]>=TUNNEL_CLEARANCE-1e-5))continue;
      for(const lane of [0,OPPOSITE_CENTER]){
        const offsets=v.map(j=>roadOffset(mesh.vertices[j],a-mesh.vertices[j+2]));
        assert.ok(Math.max(...offsets)<lane-5 || Math.min(...offsets)>lane+5);
      }
    }
  }
});
test('physics chunk streaming is bounded, reversible and leaves no sections at a remote location',()=>{
  for(let id=-20;id<=20;id++){
    const t=motorwayTunnel(id);
    for(let p=t.start-100;p<=t.end+100;p+=4){
      const indices=tunnelChunkIndices(p);assert.ok(indices.length<=3);
      if(tunnelAt(p))assert.ok(indices.includes(Math.floor(p/CHUNK_LENGTH)));
      assert.equal(new Set(indices).size,indices.length);
    }
    assert.deepEqual(tunnelChunkIndices(t.end+200),[]);
  }
});
test('roof protects both carriageways from rain without affecting above-roof or rural rain',()=>{
  for(const id of [-20,0,20]){
    const t=motorwayTunnel(id);
    for(const p of [t.start+.2,t.start+90,t.end-.2]){
      const roofs=rainSheltersNear(p);
      for(const lane of [0,OPPOSITE_CENTER]){
        const a={x:roadX(p,lane),progress:p,y:1.4};
        assert.ok(rainSheltered(roofs,a));
        assert.ok(roofs.some(r=>roofBlocksStreak(r,{...a,y:3},a)));
        assert.ok(!rainSheltered(roofs,{...a,y:TUNNEL_ROOF+1}));
      }
      assert.ok(!rainSheltered(roofs,{x:roadX(p,TUNNEL_RIGHT+20),progress:p,y:1.4}));
    }
    for(const p of [t.start-.1,t.end+.1])assert.ok(!rainSheltered(rainSheltersNear(p),{x:roadX(p,0),progress:p,y:1.4}));
  }
});
test('dry interior and wet portal transition are symmetric and elevation aware',()=>{
  const t=motorwayTunnel(0);
  for(const offset of [0,OPPOSITE_CENTER]){
    assert.equal(tunnelWetnessFactor(t.start-1,offset),1);
    assert.equal(tunnelWetnessFactor(t.start,offset),1);
    assert.equal(tunnelWetnessFactor(t.start+12,offset),.5);
    assert.equal(tunnelWetnessFactor(t.start+24,offset),0);
    assert.equal(tunnelWetnessFactor(t.end-12,offset),.5);
    assert.equal(tunnelWetnessFactor(t.end,offset),1);
    assert.equal(tunnelWetnessFactor(t.start+80,offset,TUNNEL_ROOF+1),1);
  }
  for(const offset of [TUNNEL_LEFT-1,TUNNEL_RIGHT+1,TUNNEL_MEDIAN])assert.equal(tunnelBore(t.start+80,offset),undefined);
});
test('100 km/h tunnel restrictions apply to both directions and signs stream exactly once',()=>{
  const t=motorwayTunnel(0);
  assert.equal(motorwayLimit(t.start-1),null);
  assert.equal(speedLimitAt(t.start+20,0),100);assert.equal(speedLimitAt(t.start+20,OPPOSITE_CENTER),100);
  assert.equal(motorwayLimit(t.end,-1),null);
  const atStart=regulationSigns(t.start,t.start+1).filter(s=>s.progress===t.start);
  const atEnd=regulationSigns(t.end,t.end+1).filter(s=>s.progress===t.end);
  assert.deepEqual(atStart.map(s=>[s.direction,s.limit]),[[1,100],[-1,null]]);
  assert.deepEqual(atEnd.map(s=>[s.direction,s.limit]),[[1,null],[-1,100]]);
  assert.deepEqual(regulationSigns(t.start,t.end+1),regulationSigns(t.start,t.end).concat(regulationSigns(t.end,t.end+1)));
});
test('motorway traffic streams normally through both bores and does not exceed the tunnel limit when seeded inside',()=>{
  const t=motorwayTunnel(0),p=t.start+TUNNEL_LENGTH/2;
  const traffic=new Traffic(4812,false);
  traffic.step({progress:p,offset:0,speed:0});
  const inside=traffic.activeVehicles().filter(v=>v.progress>t.start+40&&v.progress<t.end-40);
  assert.ok(inside.some(v=>v.direction===1));assert.ok(inside.some(v=>v.direction===-1));
  assert.ok(inside.every(v=>v.speed<=100/3.6+1e-6));
  const previous=new Map(inside.map(v=>[v.id,v]));
  for(let i=0;i<180;i++)traffic.step({progress:p,offset:1000,speed:0});
  const moved=traffic.activeVehicles().filter(v=>previous.has(v.id));
  for(const d of [1,-1])assert.ok(moved.some(v=>v.direction===d&&d*(v.progress-previous.get(v.id)!.progress)>0));
});
