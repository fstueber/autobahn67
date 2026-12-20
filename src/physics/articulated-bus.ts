import RAPIER from '@dimforge/rapier3d-compat';
import { ARTICULATED_REAR as rear, BUS_PROFILE, articulatedRearPosition } from '../core/vehicle.ts';
import { STEP, VEHICLE_MASS, brakeImpulse } from '../core/driving.ts';

/** A separately suspended trailing body, attached by a bounded vertical hinge.
 * Nothing in this controller sets the rear heading during normal driving. */
export class ArticulatedRear {
  readonly body:RAPIER.RigidBody;
  readonly collider:RAPIER.Collider;
  readonly joint:RAPIER.RevoluteImpulseJoint;
  private readonly wheels:RAPIER.DynamicRayCastVehicleController;
  constructor(world:RAPIER.World,front:RAPIER.RigidBody){
    const p=front.translation(),pos=articulatedRearPosition(p.x,p.z,0);
    this.body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x,p.y,pos.z).setCcdEnabled(true).setAngularDamping(1.2).setCanSleep(false));
    this.collider=world.createCollider(RAPIER.ColliderDesc.cuboid(rear.halfWidth,rear.halfHeight,rear.halfLength).setMass(rear.mass).setRestitution(0),this.body);
    const joint=world.createImpulseJoint(RAPIER.JointData.revolute({x:0,y:0,z:rear.frontAnchorZ},{x:0,y:0,z:rear.anchorZ},{x:0,y:1,z:0}),front,this.body,true);
    this.joint=joint as RAPIER.RevoluteImpulseJoint;
    this.joint.setContactsEnabled(false);this.joint.setLimits(-rear.limit,rear.limit);
    this.wheels=world.createVehicleController(this.body);this.wheels.indexUpAxis=1;this.wheels.setIndexForwardAxis=2;
    for(const x of [-BUS_PROFILE.trackHalf,BUS_PROFILE.trackHalf]){
      this.wheels.addWheel({x,y:BUS_PROFILE.wheelY,z:rear.axleZ},{x:0,y:-1,z:0},{x:1,y:0,z:0},.36,BUS_PROFILE.wheelRadius);
      const i=this.wheels.numWheels()-1;
      this.wheels.setWheelSuspensionStiffness(i,42);this.wheels.setWheelSuspensionCompression(i,4.5);this.wheels.setWheelSuspensionRelaxation(i,5.5);this.wheels.setWheelMaxSuspensionTravel(i,.2);this.wheels.setWheelMaxSuspensionForce(i,11000*rear.mass/VEHICLE_MASS);this.wheels.setWheelFrictionSlip(i,3.2);
    }
  }
  reset(front:RAPIER.RigidBody,yaw:number):void {
    const p=front.translation(),pos=articulatedRearPosition(p.x,p.z,yaw);
    this.body.setTranslation({...pos,y:p.y},true);this.body.setRotation(front.rotation(),true);this.body.setLinvel({x:0,y:0,z:0},true);this.body.setAngvel({x:0,y:0,z:0},true);
    for(let i=0;i<2;i++)this.wheels.setWheelBrake(i,0);
  }
  step(brake:number,grip:number,brakingFactor:number,filter:(c:RAPIER.Collider)=>boolean):void {
    for(let i=0;i<2;i++){
      this.wheels.setWheelBrake(i,brakeImpulse(brake,false)*rear.mass/VEHICLE_MASS*brakingFactor);
      this.wheels.setWheelFrictionSlip(i,grip);
    }
    this.wheels.updateVehicle(STEP,RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC|RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC,undefined,filter);
  }
  rebase(z:number):void {const p=this.body.translation();this.body.setTranslation({x:p.x,y:p.y,z:p.z-z},true);}
  get groundedWheels():number {return Number(this.wheels.wheelIsInContact(0))+Number(this.wheels.wheelIsInContact(1));}
}
