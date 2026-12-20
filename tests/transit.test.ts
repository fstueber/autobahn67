import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUS_CAPACITY, BusService, atBusStop, busStop, lineStops, type BusPose } from '../src/core/transit.ts';
import { BUS_PROFILE, CAR_PROFILE } from '../src/core/vehicle.ts';
import { roadOffset, steeringAngle } from '../src/core/driving.ts';
import { ruralRoute, ruralCenter, ruralHalf } from '../src/core/rural-road.ts';
import { roadSurface } from '../src/core/road-network.ts';
import { FuelTank } from '../src/core/fuel.ts';
const pose=(s=busStop(ruralRoute(0),1)):BusPose=>({x:s.x,progress:s.progress,y:1.83,yaw:s.yaw,speed:0});
function tick(service:BusService,p:BusPose,n=300){for(let i=0;i<n;i++)service.step(.1,p);}
test('bus profile has distinct mass, geometry, steering and speed; car defaults unchanged',()=>{
  assert.equal(CAR_PROFILE.mass,1350);assert.equal(BUS_PROFILE.halfLength*2,12);assert.equal(BUS_PROFILE.halfWidth*2,2.55);assert.ok(BUS_PROFILE.mass>CAR_PROFILE.mass);assert.equal(BUS_PROFILE.maxSpeed*3.6,100);
  assert.equal(steeringAngle(1,0,BUS_PROFILE.wheelbase,BUS_PROFILE.maxSteer,2.5),.62);
  const tank=new FuelTank(90,150);assert.equal(tank.telemetry.capacity,150);assert.equal(tank.refuel(100),60);
});
test('stops in both directions lie on paved rural lanes across 41 routes',()=>{
  for(let id=-20;id<=20;id++)for(const d of [1,-1] as const){const s=busStop(ruralRoute(id),d);assert.equal(roadSurface(s.progress,roadOffset(s.x,s.progress),1.83),'rural');assert.ok(atBusStop(pose(s),s));assert.ok(!atBusStop({...pose(s),yaw:s.yaw+Math.PI},s));const r=ruralRoute(id);for(const x of [-BUS_PROFILE.halfWidth,BUS_PROFILE.halfWidth])for(const z of [-BUS_PROFILE.halfLength,0,BUS_PROFILE.halfLength]){const wx=s.x+x*Math.cos(s.yaw)+z*Math.sin(s.yaw),p=s.progress+x*Math.sin(s.yaw)-z*Math.cos(s.yaw);assert.ok(Math.abs(roadOffset(wx,p)-ruralCenter(p,r))<=ruralHalf(p,r));}}
});
test('doors reject moving, wrong lane and underground pose; stay locked through closing',()=>{
  const bus=new BusService(),p=pose();assert.match(bus.toggle({...p,speed:1}),/Stop/);assert.match(bus.toggle({...p,x:p.x+4}),/Stop/);assert.match(bus.toggle({...p,y:-3}),/Stop/);
  assert.match(bus.toggle(p),/opening/);assert.ok(bus.held);assert.match(bus.toggle(p),/progress/);tick(bus,p);assert.ok(bus.served);assert.ok(bus.riders.length>0);assert.match(bus.toggle(p),/closing/);assert.ok(bus.held);tick(bus,p,9);assert.ok(!bus.held);assert.equal(bus.index,1);
});
test('riders transfer sequentially, capacity is bounded, destinations unload',()=>{
  const bus=new BusService();const p=pose();bus.toggle(p);tick(bus,p,15);assert.ok(bus.people(p).some(person=>person.moving));tick(bus,p);const n=bus.riders.length;assert.equal(n,3);bus.toggle(p);tick(bus,p,9);
  const p2=pose(bus.next);bus.toggle(p2);tick(bus,p2);assert.ok(bus.riders.every(r=>r.destination===2));bus.toggle(p2);tick(bus,p2,9);
  const p3=pose(bus.next);bus.toggle(p3);tick(bus,p3);assert.equal(bus.riders.length,0);bus.toggle(p3);tick(bus,p3,9);assert.equal(bus.completed,1);assert.equal(bus.direction,-1);assert.equal(bus.next.direction,-1);
  const capped=new BusService();for(let i=0;i<BUS_CAPACITY;i++)capped.riders.push({id:`full-${i}`,destination:2,color:0});capped.toggle(p);tick(capped,p);assert.equal(capped.riders.length,BUS_CAPACITY);assert.ok(capped.served);
});
test('only actual pending service has ETA; skipped stops and recovery reset recorded state',()=>{
  const bus=new BusService(),p=pose();assert.equal(bus.eta(bus.next,p),0);assert.equal(bus.eta(lineStops(9)[0],p),undefined);bus.toggle(p);tick(bus,p,10);bus.resetAfterRecovery();assert.ok(!bus.held);assert.equal(bus.index,0);bus.step(.1,{...p,progress:p.progress+100});assert.equal(bus.missed,1);assert.equal(bus.index,1);assert.equal(bus.eta(lineStops()[0],p),undefined);
});
