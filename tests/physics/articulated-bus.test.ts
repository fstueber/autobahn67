import {before,test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,initializePhysics} from '../../src/physics/car.ts';
import {ARTICULATED_REAR,articulatedRearPosition} from '../../src/core/vehicle.ts';
import {STEP} from '../../src/core/driving.ts';
import {cityBusRoute} from '../../src/core/city-transit.ts';
before(async()=>{await initializePhysics();});
const neutral={steer:0,throttle:0,brake:0};
function yaw(q:{x:number;y:number;z:number;w:number}){return Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));}
function hingeGap(car:Car){
  const front=car.body.translation(),rear=car.rear!.body.translation(),a=yaw(car.body.rotation()),b=yaw(car.rear!.body.rotation());
  return Math.hypot(front.x+Math.sin(a)*ARTICULATED_REAR.frontAnchorZ-rear.x-Math.sin(b)*ARTICULATED_REAR.anchorZ,front.z+Math.cos(a)*ARTICULATED_REAR.frontAnchorZ-rear.z-Math.cos(b)*ARTICULATED_REAR.anchorZ);
}
test('articulated bus owns two rigid bodies, six wheels and a bounded hinge',()=>{
  const car=new Car(90,'bus',cityBusRoute(0,1).stops[0],false,true);
  try{
    assert.ok(car.rear);assert.notEqual(car.body.handle,car.rear.body.handle);assert.equal(car.rear.joint.contactsEnabled(),false);assert.equal(car.rear.joint.limitsEnabled(),true);
    for(let i=0;i<120;i++)car.step(neutral);
    assert.equal(car.groundedWheels,6);assert.ok(hingeGap(car)<.25);
    for(let i=0;i<120;i++)car.step({steer:0,throttle:.4,brake:0});assert.ok(hingeGap(car)<.3);
    car.reset();const p=car.body.translation(),r=car.rear.body.translation(),expected=articulatedRearPosition(p.x,p.z,yaw(car.body.rotation()));assert.ok(Math.hypot(r.x-expected.x,r.z-expected.z)<.01);
  }finally{car.dispose();}
});
test('steering changes the real relative heading while keeping the rear connected',()=>{
  const car=new Car(90,'bus',undefined,false,true);
  try{
    // Wide service apron is not needed to check the hinge; keep the run short.
    for(let i=0;i<Math.round(1/STEP);i++)car.step(neutral);
    let peak=0;
    for(let i=0;i<Math.round(2/STEP);i++){
      car.step({steer:.45,throttle:.5,brake:0});const delta=yaw(car.body.rotation())-yaw(car.rear!.body.rotation());peak=Math.max(peak,Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))));assert.ok(hingeGap(car)<.5);
    }
    assert.ok(peak>.02&&peak<ARTICULATED_REAR.limit+.2);
  }finally{car.dispose();}
});
