import {test} from 'node:test';
import assert from 'node:assert/strict';
import {city,cityBoxes,cityParking} from '../src/core/city.ts';
import {hotelLiftPoint,hotelLift,HOTEL_STOREY,hotelStairRect} from '../src/core/city-interior.ts';
import {FreeWalkWorld} from '../src/core/free-walk.ts';
import {sidewalkPeople} from '../src/traffic/sidewalk-people.ts';
import {travelRoutes,travelPose,travelSignal,TravelDriver} from '../src/core/travel-network.ts';
import {parseSettings,PerformancePolicy} from '../src/core/mobile.ts';
import {surfacePixels,realisticTexture,roadNormal} from '../src/rendering/realistic-materials.ts';
import {facadeStyle} from '../src/rendering/city-detail.ts';
const pose=(x:number,progress:number,y=0)=>({x,progress,y,yaw:0,pitch:0});
test('original surface materials are deterministic, varied, mipmapped and shared',()=>{
 const a=surfacePixels('asphalt');assert.equal(a.length,256*256*4);assert.deepEqual(a,surfacePixels('asphalt'));assert.notDeepEqual(a,surfacePixels('grass'));assert.ok(new Set(a.filter((_,i)=>i%4===0)).size>40);
 const t=realisticTexture('pavers');assert.equal(t,realisticTexture('pavers'));assert.ok(t.generateMipmaps);assert.equal(roadNormal(),roadNormal());
});
test('ultra graphics persists and fixed quality never changes during slow frames',()=>{
 const settings=parseSettings('{"quality":"ultra"}'),p=new PerformancePolicy();assert.equal(settings.quality,'ultra');p.setQuality(settings.quality);for(let i=0;i<500;i++)p.sample(.06);assert.equal(p.scale,1.15);
});
test('city facades are deterministic but vary by land use and height',()=>{
 const b=cityBoxes(city(0,1)).filter(v=>v.id.includes(':tower:'));assert.ok(new Set(b.map(facadeStyle)).size>=3);assert.ok(b.filter(v=>v.height>95).every(v=>facadeStyle(v)==='glass'));
});
test('hotel has two accessible upper floors, connected by lifts and real walkable stairs',()=>{
 const c=city(0,1),boxes=cityBoxes(c),hotel=boxes.find(b=>b.id.includes(':hotel:')&&b.id.endsWith(':floor'))!,world=new FreeWalkWorld(),lift=hotelLiftPoint(hotel.x,hotel.progress);
 let p=pose(lift.x,lift.progress);assert.ok(world.at(p));for(let i=1;i<=3;i++){const next=hotelLift(boxes,p);assert.ok(next);p=next.destination;assert.equal(world.at(p)?.y,(i%3)*HOTEL_STOREY);}
 const r=hotelStairRect(hotel.x,hotel.progress);p=pose((r.left+r.right)/2,r.from-.8);assert.ok(world.at(p));for(let i=0;i<115;i++)p=world.move(p,1,0,.1);assert.ok(p.y>=4.35,JSON.stringify(p));
});
test('upper city parking ramp and deck are walkable at surveyed elevations',()=>{
 const c=city(0,1),park=cityParking(c),world=new FreeWalkWorld();assert.ok(world.at(pose((park.deckLeft+park.deckRight)/2,park.from+10,3.8)));const x=(park.left+park.deckLeft)/2;assert.ok(world.at(pose(x,park.westRamp,1.9)));
});
test('sidewalk crowd is bounded and stays outside solid buildings',()=>{
 const c=city(0,1),boxes=cityBoxes(c),p=sidewalkPeople(c.progress,c.columns[1]+35,27);assert.ok(p.length>0&&p.length<=24);assert.equal(new Set(p.map(v=>v.id)).size,p.length);
 for(const a of p)assert.ok(!boxes.some(b=>b.solid&&b.y-b.height/2<1.8&&b.y+b.height/2>0&&Math.abs(b.x-a.x)<b.width/2+.5&&Math.abs(b.progress-a.progress)<b.length/2+.5));
});
test('regional platform loop is physically part of route; automatic and manual signals use authority',()=>{
 const r=travelRoutes(0).find(r=>r.kind==='regional-rail')!;assert.equal(r.bypass?.length,2);assert.ok(r.legs.every(l=>l.length>10));const s=r.stops[1],b=r.bypass!;assert.ok(Math.abs(s.x-(b[0].x+b[1].x)/2)>5);
 let arrived=false;for(let t=0;t<2000;t+=1){const p=travelPose(r,t);if(p.stop===1&&p.doors>.95){arrived=true;assert.equal(p.x,s.x);assert.equal(travelSignal(r,t),'STOP');break;}}assert.ok(arrived);const d=new TravelDriver(r);assert.equal(travelSignal(r,0,d),'STOP');
});

test('enclosed hotels and terminals protect occupants from outdoor rain',async()=>{
 const {rainSheltersNear,rainSheltered}=await import('../src/core/rain-shelter.ts');const c=city(0,1),hotel=cityBoxes(c).find(b=>b.id.includes(':hotel:')&&b.id.endsWith(':floor'))!;
 const point={x:hotel.x,progress:hotel.progress,y:HOTEL_STOREY+1.6};assert.ok(rainSheltered(rainSheltersNear(point.progress,point.x),point));
});
test('passengers approach actual side doors and leave the queue once per stop',async()=>{
 const {passengerDoor,travelPassengers}=await import('../src/traffic/travel-passengers.ts');const r=travelRoutes(0).find(r=>r.kind==='street-tram')!,s=r.stops[0],p=travelPose(r,0),d=passengerDoor(r,p,s.access);
 assert.ok(Math.hypot(d.x-p.x,d.progress-p.progress)>r.width/2);let t=0;while(t<3000){const pose=travelPose(r,t);if(pose.stop===0&&pose.seconds>=r.dwell-3&&pose.seconds<=r.dwell-2)break;t+=.25;}assert.ok(t<3000);const early=travelPassengers(s.progress,s.x,t).filter(v=>v.id.startsWith(r.id+':stop:0:'));const later=travelPassengers(s.progress,s.x,t+10).filter(v=>v.id.startsWith(r.id+':stop:0:'));assert.ok(early.length>later.length,`${early.length} ${later.length}`);
});
