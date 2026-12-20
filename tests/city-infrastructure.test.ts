import { test } from 'node:test';
import assert from 'node:assert/strict';
import { city, cityAvenueHalf, cityRoad, cityFlyover, cityFlyoverAt, cityFlyoverHeight, cityFlyoverMesh, cityParking, cityParkingAt, cityParkingSurfaces, cityParkingRails, cityParkingBays, cityCrosswalks, cityWalkGreen, cityCrossingClosed, cityLamps, cityBoxes, CITY_FLYOVER_HEIGHT, CITY_PARKING_HEIGHT } from '../src/core/city.ts';
import { cityBusRoute } from '../src/core/city-transit.ts';
import { roadOffset, STEP } from '../src/core/driving.ts';
import { roadSurface, outsideRecoveryBounds } from '../src/core/road-network.ts';
import { speedLimitAt, detectOffences } from '../src/core/regulations.ts';
import { CityTraffic } from '../src/traffic/city-traffic.ts';
import { trafficPose } from '../src/traffic/traffic.ts';
import { rainSheltersNear, rainSheltered } from '../src/core/rain-shelter.ts';

test('central avenue has four-lane sections and connects the outer lane to each junction',()=>{
  for(const id of [-10,0,10])for(const side of [-1,1] as const){
    const c=city(id,side);
    for(const x of c.columns)assert.equal(cityAvenueHalf(c,x),5);
    for(let i=1;i<c.columns.length;i++){
      const x=(c.columns[i]+c.columns[i-1])/2;assert.equal(cityAvenueHalf(c,x),8.5);
      for(const d of [-6.5,6.5]){const p=c.progress+d,o=roadOffset(x,p);assert.ok(cityRoad(p,x));assert.equal(roadSurface(p,o),'interchange');assert.equal(speedLimitAt(p,o),50);assert.equal(outsideRecoveryBounds(p,o),false);}
    }
    assert.equal(cityLamps(c).length,12);assert.ok(cityLamps(c).every(l=>!cityRoad(l.progress,l.x)));
  }
});
test('urban flyovers have continuous gentle slopes, clearance and origin-stable collision meshes',()=>{
  for(const id of [-5,0,5])for(const side of [-1,1] as const){const c=city(id,side),b=cityFlyover(c);
    assert.equal(cityFlyoverHeight(c,b.left),0);assert.equal(cityFlyoverHeight(c,b.right),0);
    assert.equal(cityFlyoverHeight(c,c.columns[1]),CITY_FLYOVER_HEIGHT);assert.equal(cityFlyoverHeight(c,c.columns[2]),CITY_FLYOVER_HEIGHT);
    for(let x=b.left;x<b.right-.5;x+=.5){const h=cityFlyoverHeight(c,x);assert.ok(Math.abs(cityFlyoverHeight(c,x+.5)-h)/.5<.12);assert.ok(cityFlyoverAt(b.progress,x,h+.75));assert.equal(roadSurface(b.progress,roadOffset(x,b.progress),h+.75),'interchange');}
    const mesh=cityFlyoverMesh(c,0,'deck'),shift=cityFlyoverMesh(c,2048,'deck');assert.deepEqual(mesh.indices,shift.indices);
    for(let i=0;i<mesh.vertices.length;i++)assert.ok(Math.abs(shift.vertices[i]-mesh.vertices[i]-(i%3===2?2048:0))<.002);
    const x=(b.highLeft+b.highRight)/2;assert.equal(cityFlyoverAt(b.progress,x,.75),false);
    const roofs=rainSheltersNear(b.progress);assert.ok(rainSheltered(roofs,{x,progress:b.progress,y:1.6}));assert.equal(rainSheltered(roofs,{x,progress:b.progress,y:7.6}),false);
  }
});
test('two-level city car parks have connected ramps, marked bays, solid rails and 10 km/h limit',()=>{
  for(const side of [-1,1] as const){const c=city(0,side),b=cityParking(c),H=CITY_PARKING_HEIGHT;
    for(let x=b.left;x<=b.deckLeft;x+=.5){const y=H*(x-b.left)/(b.deckLeft-b.left)+.75;assert.ok(cityParkingAt(b.westRamp,x,y));assert.equal(speedLimitAt(b.westRamp,roadOffset(x,b.westRamp),y),10);}
    for(let x=b.deckRight;x<=b.right;x+=.5){const y=H*(b.right-x)/(b.right-b.deckRight)+.75;assert.ok(cityParkingAt(b.eastRamp,x,y));}
    const bays=cityParkingBays(c);assert.ok(bays.length>=48);assert.equal(bays.filter(v=>v.y===0).length,bays.filter(v=>v.y===H).length);
    for(const bay of bays){assert.ok(cityParkingAt(bay.progress,bay.x,bay.y+.75));assert.equal(outsideRecoveryBounds(bay.progress,roadOffset(bay.x,bay.progress)),false);}
    const meshes=cityParkingSurfaces(c,0);assert.equal(meshes.length,3);assert.equal(cityParkingRails(c,0).length,4);assert.ok(cityBoxes(c).some(b=>b.id.includes('parking-rail')&&b.solid));
    for(const mesh of meshes){const [a,b,d]=[...mesh.indices.slice(0,3)].map(i=>i*3),v=mesh.vertices;assert.ok((v[b+2]-v[a+2])*(v[d]-v[a])-(v[b]-v[a])*(v[d+2]-v[a+2])>0);}
  }
});
test('crosswalk phases protect pedestrians, detect red-light offences and simulate walkers',()=>{
  const c=city(0,1),w=cityCrosswalks(c)[0];
  for(let t=0;t<104;t+=.1)if(cityWalkGreen(t,c.id))assert.ok(cityCrossingClosed(t,c.id));
  const sample=(p:number,t:number)=>({progress:p,offset:roadOffset(w.x+2.35,p),time:t,speed:30});
  assert.ok(detectOffences(sample(w.progress-6.75,10),sample(w.progress-6.25,10+STEP)).some(e=>e.checkpoint.startsWith('city:walk:')));
  assert.ok(!detectOffences(sample(w.progress-6.75,35),sample(w.progress-6.25,35+STEP)).some(e=>e.checkpoint.startsWith('city:walk:')));
  const traffic=new CityTraffic(),player={progress:c.progress,offset:220,speed:0};let moving=0;
  for(let i=0;i<60*58;i++){traffic.step(player,i*STEP,0);if(i%10)continue;for(const p of traffic.pedestrians)if(p.moving){moving++;assert.ok(cityCrossingClosed(i*STEP,0));for(const car of traffic.vehicles){const v=trafficPose(car,0);assert.ok(Math.hypot(p.x-v.x,p.progress-car.progress)>2.2);}}}
  assert.ok(moving>0);
});
test('each city ring includes two distinct bus terminal platforms',()=>{for(const side of [-1,1] as const){const stops=cityBusRoute(0,side).stops;assert.match(stops[0].name,/ZOB A$/);assert.match(stops[1].name,/ZOB B$/);assert.ok(stops[1].progress-stops[0].progress>15);}});
