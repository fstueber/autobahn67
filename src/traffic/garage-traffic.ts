import { roadCenter, roadOffset, roadSlope, STEP } from '../core/driving.ts';
import { garageAt, garageBays, garageFloor, garageLocal, garagePoint, garagesNear, GARAGE_LEVELS, type Garage, type GarageBay } from '../core/garage.ts';
import { garageVisitRoute, garageRoutePose, type GarageRoute, type GarageRoutePose } from './garage-routes.ts';
import type { TrafficVehicle } from './traffic.ts';
import { VEHICLE_LENGTH, VEHICLE_WIDTH } from './vehicle-types.ts';

// Three stationary cars and at most one visiting car per level. One moving
// visitor per garage avoids conflicts on the shared two-way ramps.
export const MAX_GARAGE_TRAFFIC = GARAGE_LEVELS*4;
const PROFILE={desiredSpeed:2.5,acceleration:.8,comfortableBraking:2,headway:2,minimumGap:2,emergencyBraking:5};
const COLORS=[0x426b91,0x9b5147,0xd3d4d0,0x39464d,0xc0a164];
const PARK_SECONDS=12, ARRIVAL_DELAY=6;
export interface GaragePlayer {x:number;progress:number;y:number}
interface Visitor {level:number;bay:GarageBay;vehicle:TrafficVehicle;route?:GarageRoute;distance:number;leaving:boolean;hold:number}
function car(g:Garage,id:string,l:number,pose:GarageRoutePose,speed:number,pitch=0):TrafficVehicle {
  const {u,v,y,du,dv,reverse}=pose,p=garagePoint(g,u,v,y),sign=reverse?-1:1;
  return {id,kind:'sedan',direction:dv<0?-1:1,lane:0,progress:p.progress,offset:roadOffset(p.x,p.progress),groundY:p.y,
    poseYaw:Math.atan2(-g.side*du*sign,dv*sign),posePitch:pitch,speed,color:COLORS[l-1],profile:PROFILE,acceleration:0,braking:speed===0};
}
const bayPose=(b:GarageBay):GarageRoutePose=>({u:b.u,v:b.v,y:b.y,du:0,dv:Math.sign(b.v),reverse:false});
function nearPlayer(g:Garage,pose:GarageRoutePose,player:GaragePlayer,radius:number):boolean {
  const p=garagePoint(g,pose.u,pose.v,pose.y);
  return Math.abs(player.y-p.y-.65)<1.9&&Math.hypot(player.x-p.x,player.progress-p.progress)<radius;
}
function nearTraffic(g:Garage,pose:GarageRoutePose,vehicles:readonly TrafficVehicle[]):boolean {
  const p=garagePoint(g,pose.u,pose.v,pose.y);
  return vehicles.some(v=>{
    if(Math.abs((v.groundY??0)-p.y)>=1.9||Math.abs(v.progress-p.progress)>14)return false;
    const x=roadCenter(v.progress)+v.offset*Math.hypot(1,roadSlope(v.progress));
    // Conservative centre clearance for other vehicles, including trucks on the surface.
    return Math.hypot(x-p.x,v.progress-p.progress)<2.6+Math.hypot(VEHICLE_LENGTH[v.kind],VEHICLE_WIDTH[v.kind])/2;
  });
}
export class GarageTraffic {
  private active:Garage|undefined;
  private parked:TrafficVehicle[]=[];
  private visitors:Visitor[]=[];
  private level=1;
  private cooldown=0;
  private serial=0;
  get vehicles():TrafficVehicle[] {return [...this.parked,...this.visitors.map(v=>v.vehicle)];}
  get garage():Garage|undefined {return this.active;}
  /** Reserve the shared village side street while a visitor approaches the entrance. */
  get blocksVillageAccess():number|undefined {
    const g=this.active,v=this.visitors.find(v=>v.route);
    if(!g||g.scenic||!v)return;
    if(garageRoutePose(v.route!,v.distance).u<22)return g.routeId;
  }
  private visitor(g:Garage,bay:GarageBay,inbound:boolean):Visitor {
    const route=inbound?garageVisitRoute(g,bay):undefined;
    const pose=route?garageRoutePose(route,0):bayPose(bay);
    return {level:bay.level,bay,vehicle:car(g,`garage:${g.id}:visitor:${this.serial++}`,bay.level,pose,0),route,distance:0,leaving:false,hold:0};
  }
  step(player:GaragePlayer|undefined,dt=STEP,surfaceTraffic:readonly TrafficVehicle[]=[]):void {
    if(!player||![player.x,player.progress,player.y,dt].every(Number.isFinite)||dt<=0||dt>.1)return;
    const candidates=garagesNear(player.progress-40,player.progress+40);
    const g=candidates.find(g=>{const {u}=garageLocal(g,player.x,player.progress);return u>=-g.approach-35&&u<=115;});
    if(g?.id!==this.active?.id){
      this.active=g;this.parked=[];this.visitors=[];this.level=1;this.cooldown=4;
      if(g)for(let l=1;l<=GARAGE_LEVELS;l++){
        const bays=garageBays(g,l);
        for(const i of [1,4,7]){const bay=bays[i];if(!nearPlayer(g,bayPose(bay),player,5))this.parked.push(car(g,`garage:${bay.id}`,l,bayPose(bay),0));}
        const bay=bays[13];
        if(!nearPlayer(g,bayPose(bay),player,5))this.visitors.push(this.visitor(g,bay,false));
      }
    }
    if(!g)return;
    const crossingActive=!g.scenic&&surfaceTraffic.some(v=>v.id.startsWith(`village:${g.routeId}:cross:`));
    const moving=this.visitors.find(v=>v.route);
    if(moving){
      const route=moving.route!;
      moving.hold=Math.max(0,moving.hold-dt);
      // The exact route includes its floor height. A vehicle on another deck
      // does not block the route unless it actually occupies a ramp landing.
      const blocked=moving.hold>0||[0,2,4,6].some(d=>{
        const p=garageRoutePose(route,moving.distance+d);
        return (crossingActive&&p.u<10)||nearPlayer(g,p,player,4.6)||nearTraffic(g,p,surfaceTraffic);
      });
      const remaining=route.length-moving.distance;
      const target=blocked?0:Math.min(PROFILE.desiredSpeed,Math.sqrt(2*PROFILE.comfortableBraking*remaining));
      const speed=Math.min(target,moving.vehicle.speed+PROFILE.acceleration*dt);
      moving.distance=Math.min(route.length,moving.distance+speed*dt);
      const done=route.length-moving.distance<.001;
      const pose=garageRoutePose(route,done?route.length:moving.distance);
      const a=Math.max(0,moving.distance-.5),b=Math.min(route.length,moving.distance+.5);
      const pitch=Math.atan2(garageRoutePose(route,b).y-garageRoutePose(route,a).y,b-a)*(pose.reverse?-1:1);
      const next=car(g,moving.vehicle.id,moving.level,pose,done?0:speed,pitch);
      moving.vehicle={...next,acceleration:(next.speed-moving.vehicle.speed)/dt,braking:next.speed<moving.vehicle.speed||next.speed===0};
      if(done){
        moving.route=undefined;
        if(moving.leaving){this.visitors=this.visitors.filter(v=>v!==moving);this.cooldown=ARRIVAL_DELAY;}
        else {this.level=this.level%GARAGE_LEVELS+1;this.cooldown=PARK_SECONDS;}
      }
      return;
    }
    this.cooldown=Math.max(0,this.cooldown-dt);if(this.cooldown>0)return;
    const waiting=this.visitors.find(v=>v.level===this.level);
    if(waiting){waiting.route=garageVisitRoute(g,waiting.bay,true);waiting.leaving=true;waiting.distance=0;return;}
    // A replacement may choose another bay if the player parked in the vacated one.
    const bays=garageBays(g,this.level);
    const bay=[13,11,15].map(i=>bays[i]).find(b=>!this.isOccupied(b)&&!nearPlayer(g,bayPose(b),player,5));
    if(!bay)return;
    const route=garageVisitRoute(g,bay),start=garageRoutePose(route,0);
    if(crossingActive||nearPlayer(g,start,player,9)||nearTraffic(g,start,surfaceTraffic))return;
    this.visitors.push(this.visitor(g,bay,true));
  }
  reportContact(id:string):void {const v=this.visitors.find(v=>v.vehicle.id===id);if(v)v.hold=2;}
  isOccupied(bay:GarageBay):boolean {
    // Release a departing bay only after the rear of the car has cleared it.
    if(this.visitors.some(v=>v.bay.id===bay.id&&(!v.leaving||v.distance<9)))return true;
    return this.parked.some(v=>v.id===`garage:${bay.id}`);
  }
  freeBays(g:Garage,level:number):number {return garageBays(g,level).filter(b=>!this.isOccupied(b)).length;}
}
/** Player must be wholly within a free marked bay, aligned and secured. */
export function playerGarageBay(player:GaragePlayer,yaw:number,speed:number,secured:boolean,traffic:GarageTraffic):GarageBay|undefined {
  if(!secured||!Number.isFinite(speed)||Math.abs(speed)>.3||!Number.isFinite(yaw))return;
  const at=garageAt(player.progress,player.x,player.y);if(!at||at.ramp||!at.level)return;
  // Bays face +/- global progress. Allow either nose-in or reverse parking.
  const angle=Math.acos(Math.min(1,Math.abs(Math.cos(yaw))));if(angle>.13)return;
  const sideHalf=.88*Math.cos(angle)+2.325*Math.sin(angle),lengthHalf=2.325*Math.cos(angle)+.88*Math.sin(angle);
  return garageBays(at.garage,at.level).find(b=>!traffic.isOccupied(b)&&Math.abs(b.x-player.x)+sideHalf<=1.6&&Math.abs(b.progress-player.progress)+lengthHalf<=3);
}
