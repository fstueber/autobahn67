import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GARAGE_LEVELS,GARAGE_STOREY,GARAGE_COLORS,GARAGE_ENTRY,GARAGE_END,GARAGE_DECK_HALF,GARAGE_ENTRY_HALF,garageAt,garageBays,garageBoxes,garageFloor,garageHole,garageLocal,garageOffset,garagePoint,garageRampMesh,garageRamps,garagesNear,rampHeight,villageGarage } from '../src/core/garage.ts';
import { ruralRoute,ruralBoxes } from '../src/core/rural-road.ts';
import { roadSurface,outsideRecoveryBounds } from '../src/core/road-network.ts';
import { roadOffset,STEP } from '../src/core/driving.ts';
import { speedLimitAt,detectOffences } from '../src/core/regulations.ts';
import { GarageTraffic,playerGarageBay,MAX_GARAGE_TRAFFIC } from '../src/traffic/garage-traffic.ts';
import { garageVisitRoute,garageRoutePose,garageArrivalU } from '../src/traffic/garage-routes.ts';
import { Traffic,trafficPose } from '../src/traffic/traffic.ts';
import { cruiseLeader } from '../src/traffic/cruise-leader.ts';
import { rainSheltersNear,rainSheltered } from '../src/core/rain-shelter.ts';
import { wetTraffic } from '../src/core/wet-road.ts';

test('every main and scenic village has a connected, unobstructed underground entrance',()=>{
  for(let id=-20;id<=20;id++)for(const scenic of [false,true]){
    const r=ruralRoute(id),g=villageGarage(r,scenic),hole=garageHole(g);
    assert.ok(garagesNear(g.progress-1,g.progress+1).some(x=>x.id===g.id));
    assert.ok(hole.left>=-500&&hole.right<=500);
    assert.equal(hole.to-hole.from,GARAGE_ENTRY_HALF*2);
    for(let u=-g.approach+1;u<=GARAGE_ENTRY;u++){
      const y=u<0?0:rampHeight(garageRamps()[0],u)!;
      const p=garagePoint(g,u,0,y+.65),o=roadOffset(p.x,p.progress);
      assert.notEqual(roadSurface(p.progress,o,p.y),'grass',`${g.id} u=${u}`);
      assert.equal(outsideRecoveryBounds(p.progress,o),false);
      for(const b of ruralBoxes(r).filter(b=>b.solid)){
        // Conservative bound for rotated building footprints; allow ample width for a car.
        assert.ok(Math.hypot(p.x-b.x,p.progress-b.progress)>Math.hypot(b.width,b.length)/2+1.1,`${g.id} ${b.id} u=${u}`);
      }
    }
  }
});
test('five uniquely coloured floors are distinct from the ground and from each other',()=>{
  assert.equal(new Set(GARAGE_COLORS).size,GARAGE_LEVELS);
  for(const scenic of [false,true]){
    const g=villageGarage(ruralRoute(0),scenic);
    for(let l=1;l<=GARAGE_LEVELS;l++){
      const y=garageFloor(l),p=garagePoint(g,55,0,y+.65),o=roadOffset(p.x,p.progress);
      assert.equal(garageAt(p.progress,p.x,p.y)?.level,l);
      assert.equal(roadSurface(p.progress,o,p.y),'garage');assert.equal(speedLimitAt(p.progress,o,p.y),10);
      assert.equal(outsideRecoveryBounds(p.progress,o),false);
      assert.equal(garageBays(g,l).length,18);
      const slabs=garageBoxes(g).filter(b=>b.kind==='floor'&&Math.abs(b.y+b.height/2-y)<1e-8);assert.equal(slabs.length,1);
      assert.ok(GARAGE_STOREY-slabs[0].height>3.4);
    }
    const roof=garagePoint(g,55,0,.65);
    assert.equal(garageAt(roof.progress,roof.x,roof.y),undefined);
    const below=garagePoint(g,55,0,garageFloor(5)-3);
    assert.equal(garageAt(below.progress,below.x,below.y),undefined);
  }
});
test('inter-floor ramps have exact level joins, moderate grades and upward-facing collision triangles',()=>{
  for(const scenic of [false,true]){
    const g=villageGarage(ruralRoute(0),scenic),ramps=garageRamps();assert.equal(ramps.length,5);
    for(const r of ramps){
      const elevations=[r.sections[0].y,r.sections.at(-1)!.y].sort((a,b)=>b-a);
      assert.deepEqual(elevations,[garageFloor(r.level)||0,garageFloor(r.level+1)]);
      for(let i=1;i<r.sections.length;i++)assert.ok(Math.abs((r.sections[i].y-r.sections[i-1].y)/(r.sections[i].u-r.sections[i-1].u))<=.16);
      for(let u=r.sections[0].u;u<=r.sections.at(-1)!.u;u+=.5){
        const y=rampHeight(r,u)!,p=garagePoint(g,u,(r.v0+r.v1)/2,y+.65);
        assert.equal(garageAt(p.progress,p.x,p.y)?.floor,y);
      }
      const mesh=garageRampMesh(g,r,g.progress,'surface');
      assert.ok([...mesh.indices].every(i=>i<mesh.vertices.length/3));
      for(let k=0;k<r.sections.length-1;k++){
        const at=k*24;
        for(const tri of [at,at+3]){
          const [a,b,c]=[0,1,2].map(n=>mesh.indices[tri+n]*3),v=mesh.vertices;
          const ny=(v[b+2]-v[a+2])*(v[c]-v[a])-(v[b]-v[a])*(v[c+2]-v[a+2]);assert.ok(ny>0);
        }
      }
    }
  }
});
test('all landing openings admit a full-width passenger vehicle and the aisle stays clear',()=>{
  for(const scenic of [false,true]){
    const g=villageGarage(ruralRoute(0),scenic),boxes=garageBoxes(g).filter(b=>b.kind==='wall'||b.kind==='column');
    const clear=(u:number,v:number,y:number,alongU:boolean)=>{
      const p=garagePoint(g,u,v,y+.75);
      for(const b of boxes){
        if(Math.abs(p.y-b.y)>.3+b.height/2)continue;
        assert.ok(Math.abs(p.x-b.x)>(alongU?2.325:.95)+b.width/2||Math.abs(p.progress-b.progress)>(alongU?.95:2.325)+b.length/2,`blocked ${u},${v},${y}`);
      }
    };
    for(let l=1;l<=GARAGE_LEVELS;l++)for(let u=33;u<=77;u++)clear(u,0,garageFloor(l),true);
    for(const r of garageRamps().slice(1))for(const end of [r.sections[0],r.sections.at(-1)!]){
      const u=end.u===GARAGE_ENTRY?end.u+4:end.u-4,side=Math.sign(r.v0+r.v1);
      for(let v=8;v<=21;v+=.5)clear(u,v*side,end.y,false);
    }
    for(let u=27;u<34;u+=.5)clear(u,0,rampHeight(garageRamps()[0],Math.min(u,30))!,true);
  }
});
test('garage traffic cycles arriving and departing visitors across every floor with a bounded population',()=>{
  const g=villageGarage(ruralRoute(0)),traffic=new GarageTraffic(),player=garagePoint(g,55,0,.65);
  traffic.step(player);assert.equal(traffic.vehicles.length,MAX_GARAGE_TRAFFIC);
  const initial=new Set(traffic.vehicles.map(v=>v.id)),departed=new Set<string>(),arrived=new Set<number>();
  let previous=new Map(traffic.vehicles.map(v=>[v.id,v]));let uphill=false,downhill=false;
  for(let i=0;i<24000;i++){
    traffic.step(player,.1);const vehicles=traffic.vehicles;
    assert.ok(vehicles.length<=MAX_GARAGE_TRAFFIC);assert.ok(vehicles.filter(v=>v.speed>0).length<=1);
    for(const v of vehicles){
      const p=trafficPose(v,0),local=garageLocal(g,p.x,v.progress),old=previous.get(v.id);
      assert.ok(Math.abs(v.posePitch??0)<.17);uphill ||= (v.posePitch??0)>.05;downhill ||= (v.posePitch??0)<-.05;
      assert.ok(local.u>=garageArrivalU(g)-.001&&local.u<=80&&Math.abs(local.v)<=25.5);
      if(old){assert.ok(Math.abs((v.groundY??0)-(old.groundY??0))<.1);assert.ok(Math.hypot(p.x-trafficPose(old,0).x,v.progress-old.progress)<.26);}
      if(!initial.has(v.id)&&v.speed===0&&Math.abs(local.v-12.5)<.001){const level=Math.round(-v.groundY!/GARAGE_STOREY);arrived.add(level);}
    }
    const ids=new Set(vehicles.map(v=>v.id));for(const id of previous.keys())if(!ids.has(id)&&initial.has(id))departed.add(id);
    previous=new Map(vehicles.map(v=>[v.id,v]));
    if(arrived.size===5)break;
  }
  assert.ok(uphill&&downhill);assert.equal(departed.size,5);assert.deepEqual([...arrived].sort(),[1,2,3,4,5]);
  assert.equal(new Set(traffic.vehicles.map(v=>v.id)).size,MAX_GARAGE_TRAFFIC);
  for(let l=1;l<=GARAGE_LEVELS;l++)assert.equal(traffic.freeBays(g,l),14);
  traffic.step({x:0,progress:0,y:.65});assert.equal(traffic.vehicles.length,0);
});
test('AI departure yields to a player on the same level but not to a player on a different level',()=>{
  const g=villageGarage(ruralRoute(0)),b=garageBays(g,1)[13],t=new GarageTraffic();
  t.step(garagePoint(g,55,0,.65));
  const moving=()=>t.vehicles.find(v=>v.id.includes(':visitor:'))!;
  const initial=moving();
  const block=garagePoint(g,b.u,b.v-4,garageFloor(1)+.65);
  for(let i=0;i<100;i++)t.step(block,.1);
  assert.equal(moving().speed,0);assert.equal(moving().progress,initial.progress);
  for(let i=0;i<100;i++)t.step({...block,y:garageFloor(2)+.65},.1);
  assert.notEqual(moving().progress,initial.progress);
});
test('a vacated parking bay is released and a replacement chooses a different free bay',()=>{
  const g=villageGarage(ruralRoute(0)),b=garageBays(g,1)[13],t=new GarageTraffic(),roof=garagePoint(g,55,0,.65);
  t.step(roof);assert.equal(t.isOccupied(b),true);
  const id=t.vehicles.find(v=>v.id.includes(':visitor:'))!.id;
  for(let i=0;i<1000&&t.vehicles.some(v=>v.id===id);i++)t.step(roof,.1);
  assert.equal(t.isOccupied(b),false);assert.equal(t.freeBays(g,1),15);
  const player={...b,y:b.y+.65};
  for(let i=0;i<100;i++)t.step(player,.1);
  assert.equal(t.isOccupied(b),false);assert.equal(t.freeBays(g,1),14);
  assert.equal(playerGarageBay(player,0,0,true,t)?.id,b.id);
});
test('a garage arrival waits for a clear approach and reports contact without advancing',()=>{
  const g=villageGarage(ruralRoute(0)),t=new GarageTraffic(),roof=garagePoint(g,55,0,.65);
  t.step(roof);const id=t.vehicles.find(v=>v.id.includes(':visitor:'))!.id;
  for(let i=0;i<1000&&t.vehicles.some(v=>v.id===id);i++)t.step(roof,.1);
  const start=garagePoint(g,garageArrivalU(g),0,.65);
  for(let i=0;i<120;i++)t.step(start,.1);
  assert.equal(t.vehicles.length,MAX_GARAGE_TRAFFIC-1);
  // Surface vehicles on the arrival path also prevent a new visitor from spawning.
  const blocker={...t.vehicles[0],id:'surface-blocker',progress:start.progress,offset:roadOffset(start.x,start.progress),groundY:0};
  for(let i=0;i<100;i++)t.step(roof,.1,[blocker]);
  assert.equal(t.vehicles.length,MAX_GARAGE_TRAFFIC-1);
  t.step(roof,.1);assert.equal(t.vehicles.length,MAX_GARAGE_TRAFFIC);
  const arrival=t.vehicles.at(-1)!;t.reportContact(arrival.id);
  for(let i=0;i<10;i++)t.step(roof,.1);
  assert.equal(t.vehicles.at(-1)!.offset,arrival.offset);
});
test('streaming a garage never spawns a car into an occupied player bay',()=>{
  const g=villageGarage(ruralRoute(0)),b=garageBays(g,3)[13],t=new GarageTraffic();
  t.step({...b,y:b.y+.65});assert.equal(t.isOccupied(b),false);
  assert.equal(playerGarageBay({...b,y:b.y+.65},0,0,true,t)?.id,b.id);
});
test('player can mark a free aligned secured parking bay, but cannot mark a reserved bay',()=>{
  const g=villageGarage(ruralRoute(0)),t=new GarageTraffic(),b=garageBays(g,3),free=b[0],occupied=b[1];t.step(garagePoint(g,-8,0,.65));
  const p={...free,y:free.y+.65};
  assert.equal(playerGarageBay(p,0,0,true,t)?.id,free.id);
  assert.equal(playerGarageBay(p,Math.PI,0,true,t)?.id,free.id);
  assert.equal(playerGarageBay(p,0,.5,true,t),undefined);assert.equal(playerGarageBay(p,0,0,false,t),undefined);
  assert.equal(playerGarageBay(p,Math.PI/2,0,true,t),undefined);
  assert.equal(playerGarageBay({...occupied,y:occupied.y+.65},0,0,true,t),undefined);
  assert.equal(playerGarageBay({...b[13],y:b[13].y+.65},0,0,true,t),undefined);
});
test('garage traffic uses actual elevation in the shared fleet and is excluded from surface effects',()=>{
  const g=villageGarage(ruralRoute(0)),t=new Traffic(),p=garagePoint(g,55,0,garageFloor(3)+.65);
  t.step({progress:p.progress,offset:1000,speed:0,garagePlayer:p});
  const cars=t.allVehicles().filter(v=>v.groundY!==undefined);assert.equal(cars.length,MAX_GARAGE_TRAFFIC);
  const c=cars[0];assert.equal(trafficPose(c,0).y,c.groundY);assert.equal(trafficPose(c,2048).z-trafficPose(c,0).z,2048);
  assert.equal(cruiseLeader(c.progress-4,c.offset,cars,c.direction),undefined);assert.equal(wetTraffic(cars,p.progress,1).length,0);
  assert.ok(t.sampleScene(p.progress).some(v=>v.id===c.id));
});
test('underground ceilings shield rain without hiding rain on the open entrance ramp',()=>{
  const g=villageGarage(ruralRoute(0)),roofs=rainSheltersNear(g.progress);
  for(let l=1;l<=GARAGE_LEVELS;l++)assert.equal(rainSheltered(roofs,garagePoint(g,55,0,garageFloor(l)+1.4)),true);
  assert.equal(rainSheltered(roofs,garagePoint(g,15,0,-1)),false);
  assert.equal(rainSheltered(roofs,garagePoint(g,55,0,1.4)),false);
  const a=garagePoint(g,55,0,garageFloor(2)+.65),b=garagePoint(g,55,.5,garageFloor(2)+.65);
  assert.deepEqual(detectOffences({progress:a.progress,offset:garageOffset(g,55,0),height:a.y,speed:50,time:1},{progress:b.progress,offset:garageOffset(g,55,.5),height:b.y,speed:50,time:1+STEP}),[]);
});

test('all ramp pads admit a 5 m radius passenger-car turn without hitting the concrete walls',()=>{
  const overlaps=(x:number,p:number,du:number,dv:number,b:{x:number;progress:number;width:number;length:number},side:number)=>{
    const dx=b.x-x,dz=b.progress-p,fx=side*du,fz=dv,rx=-fz,rz=fx,hx=b.width/2,hz=b.length/2,L=2.325,W=.95;
    return Math.abs(dx)<=hx+L*Math.abs(fx)+W*Math.abs(rx)&&Math.abs(dz)<=hz+L*Math.abs(fz)+W*Math.abs(rz)&&
      Math.abs(dx*fx+dz*fz)<=L+hx*Math.abs(fx)+hz*Math.abs(fz)&&Math.abs(dx*rx+dz*rz)<=W+hx*Math.abs(rx)+hz*Math.abs(rz);
  };
  for(const scenic of [false,true]){
    const g=villageGarage(ruralRoute(0),scenic),boxes=garageBoxes(g).filter(b=>b.kind==='wall'||b.kind==='column');
    for(const r of garageRamps().slice(1))for(const end of [r.sections[0],r.sections.at(-1)!]){
      const d=end.u===GARAGE_ENTRY?1:-1,u=end.u+d*3.1,side=Math.sign(r.v0+r.v1);
      for(let i=0;i<=100;i++){
        const t=i/100*Math.PI/2,p=garagePoint(g,u+d*5*(1-Math.cos(t)),side*(16.25+5*Math.sin(t)),end.y+.75);
        for(const b of boxes)if(Math.abs(p.y-b.y)<=.3+b.height/2)assert.equal(overlaps(p.x,p.progress,d*Math.sin(t),side*Math.cos(t),b,g.side),false);
      }
    }
  }
});

test('visitor routes reach every level and reverse only out of bays, with continuous headings and clear footprints',()=>{
  for(const id of [-20,0,20])for(const scenic of [false,true]){
    const g=villageGarage(ruralRoute(id),scenic),boxes=garageBoxes(g).filter(b=>b.kind==='wall'||b.kind==='column');
    for(let level=1;level<=5;level++)for(const leaving of [false,true])for(const index of [11,13,15]){
      const bay=garageBays(g,level)[index],route=garageVisitRoute(g,bay,leaving);
      const start=garageRoutePose(route,0),end=garageRoutePose(route,route.length);
      assert.equal(start.y,leaving?bay.y:0);assert.equal(end.y,leaving?0:bay.y);
      assert.ok(Math.abs((leaving?start:end).u-bay.u)<1e-8);assert.ok(Math.abs((leaving?start:end).v-bay.v)<1e-8);
      let previous=start;
      for(let d=0;d<=route.length;d+=.5){
        const p=garageRoutePose(route,d),w=garagePoint(g,p.u,p.v,p.y+.75),sign=p.reverse?-1:1,prevSign=previous.reverse?-1:1;
        assert.ok(Math.abs(previous.y-p.y)<.09);assert.ok((p.du*previous.du+p.dv*previous.dv)*sign*prevSign>.98,`heading jump ${g.id} B${level} ${d}`);
        assert.ok(!p.reverse||leaving&&d<16);
        if(p.u>=0)assert.ok(garageAt(w.progress,w.x,p.y+.65),`missing surface ${g.id} B${level} ${d}`);
        const fx=g.side*p.du,fz=p.dv,rx=-fz,rz=fx,L=2.325,W=.95;
        for(const b of boxes){
          if(Math.abs(w.y-b.y)>.3+b.height/2)continue;
          const dx=b.x-w.x,dz=b.progress-w.progress,hx=b.width/2,hz=b.length/2;
          const overlap=Math.abs(dx)<=hx+L*Math.abs(fx)+W*Math.abs(rx)&&Math.abs(dz)<=hz+L*Math.abs(fz)+W*Math.abs(rz)&&Math.abs(dx*fx+dz*fz)<=L+hx*Math.abs(fx)+hz*Math.abs(fz)&&Math.abs(dx*rx+dz*rz)<=W+hx*Math.abs(rx)+hz*Math.abs(rz);
          assert.equal(overlap,false,`wall collision ${g.id} B${level} ${d}`);
        }
        previous=p;
      }
    }
  }
});

test('main garage access waits for an existing village crossing before admitting a visitor',()=>{
  const g=villageGarage(ruralRoute(0)),traffic=new GarageTraffic(),roof=garagePoint(g,55,0,.65);
  traffic.step(roof);
  const v=traffic.vehicles.find(v=>v.id.includes(':visitor:'))!;
  const crossing={...v,id:`village:${g.routeId}:cross:1`,progress:g.progress+20,groundY:0};
  for(let i=0;i<1000;i++)traffic.step(roof,.1,[crossing]);
  const waiting=traffic.vehicles.find(car=>car.id===v.id)!;
  assert.ok(waiting);assert.equal(waiting.speed,0);assert.equal(traffic.blocksVillageAccess,g.routeId);
  for(let i=0;i<1000&&traffic.vehicles.some(car=>car.id===v.id);i++)traffic.step(roof,.1);
  assert.ok(!traffic.vehicles.some(car=>car.id===v.id));
});
