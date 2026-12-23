import type {AdaptiveCitySignals} from '../core/city-signals.ts';
import { STEP, roadOffset, roadCenter, roadSlope } from '../core/driving.ts';
import { citiesNear, citySignalPhase, citySignalOffset, cityAt } from '../core/city.ts';
import { CityBusService, atCityBusStop, cityBusPoseAt, cityBusProjection, loopDistance, type CityBusStop } from '../core/city-transit.ts';
import { BUS_PROFILE } from '../core/vehicle.ts';
import { advanceDriver, driverAcceleration, weatherDriver, type DriverProfile, type Leader } from './driver.ts';
import { VEHICLE_LENGTH } from './vehicle-types.ts';
import type { TrafficPlayer, TrafficVehicle } from './traffic.ts';
import type { BusPose } from '../core/transit.ts';
import type { TransitArrival } from './transit-traffic.ts';

export const MAX_CITY_TRANSIT_TRAFFIC=4;
export const MAX_SUBURBAN_BUSES=4;
const PROFILE:DriverProfile={desiredSpeed:38/3.6,acceleration:1.35,comfortableBraking:2.3,emergencyBraking:6.2,headway:1.6,minimumGap:3};
export interface CityTransitRun {key:string;x:number;distance:number;vehicle:TrafficVehicle;service:CityBusService;yieldTime:number}
export function cityTransitPose(run:CityTransitRun):BusPose {
  const v=run.vehicle;return {x:run.x,progress:v.progress,y:BUS_PROFILE.spawnY,yaw:v.poseYaw??0,speed:v.speed};
}
const worldX=(v:{progress:number;offset:number})=>roadCenter(v.progress)+v.offset*Math.hypot(1,roadSlope(v.progress));
export class CityTransitTraffic {
  passengerId?:string;
  private active:CityTransitRun[]=[];private serial=0;
  get vehicles():TrafficVehicle[]{return this.active.map(r=>r.vehicle);}
  get runs():readonly CityTransitRun[]{return this.active;}
  clearNear(progress:number):void {this.active=this.active.filter(r=>Math.abs(r.vehicle.progress-progress)>25);}
  reportContact(id:string):void {const run=this.active.find(r=>r.vehicle.id===id);if(run)run.yieldTime=2;}
  arrivals(stop:CityBusStop):TransitArrival[]{return this.active.flatMap(r=>{const eta=r.service.eta(stop,cityTransitPose(r));return eta===undefined?[]:[{line:r.service.line,target:r.service.target,eta}];}).sort((a,b)=>a.eta-b.eta);}
  step(player:TrafficPlayer|undefined,time:number,risk=0,traffic:readonly TrafficVehicle[]=[],signals?:AdaptiveCitySignals):void {
    if(!player){this.active=[];return;}
    const cities=citiesNear(player.progress-150,player.progress+150),px=player.garagePlayer?.x??worldX(player),pp=player.progress;
    const playerGround=(player.garagePlayer?.y??.75)>0&&(player.garagePlayer?.y??.75)<3;
    const desired=new Set(cities.flatMap(c=>[0,4].map(i=>`${c.id}:${c.side}:${i}`)));
    const district=cityAt(pp,px,10),expanded=!!district&&(px<district.columns[0]-20||px>district.columns.at(-1)!+20||Math.abs(pp-district.progress)>145);
    for(const c of cities)if(expanded||this.active.some(r=>r.key.startsWith(`${c.id}:${c.side}:outer:`)))for(const i of [0,12])desired.add(`${c.id}:${c.side}:outer:${i}`);
    this.active=this.active.filter(r=>desired.has(r.key)||r.vehicle.id===this.passengerId);
    for(const c of cities)for(const start of [0,4]){
      const key=`${c.id}:${c.side}:${start}`;
      if(this.active.filter(r=>!r.key.includes(':outer:')).length>=MAX_CITY_TRANSIT_TRAFFIC||this.active.some(r=>r.key===key))continue;
      const service=new CityBusService(c.id,c.side,undefined,`citybus-${this.serial}`,start),stop=service.next;
      if(playerGround&&Math.hypot(stop.x-px,stop.progress-pp)<45)continue;
      if([...this.vehicles,...traffic].some(v=>Math.hypot(worldX(v)-stop.x,v.progress-stop.progress)<20))continue;
      const id=`city-bus:${c.id}:${c.side}:${this.serial++}`;
      this.active.push({key,x:stop.x,distance:stop.distance,service,yieldTime:0,vehicle:{id,kind:'bus',direction:stop.direction,lane:0,progress:stop.progress,offset:roadOffset(stop.x,stop.progress),poseYaw:stop.yaw,speed:0,color:c.side===1?0x187d91:0xa85132,profile:PROFILE,acceleration:0,braking:true}});
    }
    if(expanded)for(const c of cities)for(const start of [0,12]){
      const key=`${c.id}:${c.side}:outer:${start}`;
      if(this.active.some(r=>r.key===key)||this.active.filter(r=>r.key.includes(':outer:')).length>=MAX_SUBURBAN_BUSES)continue;
      const service=new CityBusService(c.id,c.side,c.side===1?'401':'402',`suburban-${this.serial}`,start,90,true),stop=service.next;
      if(playerGround&&Math.hypot(stop.x-px,stop.progress-pp)<45||[...this.vehicles,...traffic].some(v=>Math.hypot(worldX(v)-stop.x,v.progress-stop.progress)<20))continue;
      const id=`suburban-bus:${c.id}:${c.side}:${this.serial++}`;
      this.active.push({key,x:stop.x,distance:stop.distance,service,yieldTime:0,vehicle:{id,kind:'bus',direction:stop.direction,lane:0,progress:stop.progress,offset:roadOffset(stop.x,stop.progress),poseYaw:stop.yaw,speed:0,color:0x47754f,profile:PROFILE,acceleration:0,braking:true}});
    }
    for(const run of this.active){
      const v=run.vehicle,s=run.service,pose=cityTransitPose(run),route=s.route;
      if(!s.held&&atCityBusStop(pose,s.next))s.toggle(pose);
      if(s.doors&&!s.busy&&s.elapsed>=s.scheduled+6)s.toggle(pose);
      s.step(STEP,pose);run.yieldTime=Math.max(0,run.yieldTime-STEP);
      if(s.held){run.vehicle={...v,speed:0,acceleration:0,braking:true};continue;}
      let remaining=loopDistance(run.distance,s.next.distance,route.length);
      if(remaining>route.length-1e-5)remaining=0;
      const nearTurn=cityBusPoseAt(route,run.distance+Math.max(4,v.speed*2)).turning||cityBusPoseAt(route,run.distance).turning;
      const profile=weatherDriver({...PROFILE,desiredSpeed:nearTurn?4:PROFILE.desiredSpeed},risk);
      let leader:Leader|undefined,maxDistance=remaining;
      const hold=(gap:number,speed=0,clearance=profile.minimumGap)=>{if(!leader||gap<leader.gap)leader={gap,speed};maxDistance=Math.min(maxDistance,Math.max(0,gap-clearance));};
      hold(remaining+profile.minimumGap);
      for(const other of this.active){if(other===run||other.service.cityId!==s.cityId||other.service.side!==s.side||other.service.line!==s.line)continue;
        const gap=loopDistance(run.distance,other.distance,route.length);if(gap<100)hold(gap-12,other.vehicle.speed);}
      // Project road users onto the actual lane, rather than comparing the curved motorway offset.
      const consider=(x:number,p:number,speed:number,half:number)=>{
        if(Math.hypot(x-run.x,p-v.progress)>85)return;
        const q=cityBusProjection(route,x,p),ahead=loopDistance(run.distance,q.distance,route.length);
        if(q.error<2.6&&ahead<85)hold(ahead-6-half,speed);
      };
      if(playerGround)consider(px,pp,0,player.halfLength??2.3);
      for(const other of traffic){if(Math.abs(other.groundY??0)>1)continue;consider(worldX(other),other.progress,0,VEHICLE_LENGTH[other.kind]/2);}
      for(const gate of route.gates){const gap=loopDistance(run.distance,gate.distance,route.length);if(gap>70)continue;
        const blocked=traffic.some(o=>Math.abs(o.progress-gate.progress)<7&&Math.abs(worldX(o)-gate.x)<7)||playerGround&&Math.hypot(px-gate.x,pp-gate.progress)<9;
        if((signals?.phase(time,s.cityId,gate.axis,citySignalOffset(s.cityId,gate.x,gate.progress))??citySignalPhase(time,s.cityId,gate.axis,citySignalOffset(s.cityId,gate.x,gate.progress)))!=='green'||blocked)hold(gap+profile.minimumGap);
      }
      const motion=advanceDriver(v.speed,run.yieldTime>0?-profile.emergencyBraking:driverAcceleration(profile,v.speed,leader));
      let travel=Math.min(motion.distance,maxDistance),speed=travel<motion.distance?Math.min(motion.speed,travel/STEP):motion.speed;
      if(remaining-travel<.07&&speed<.3){travel=remaining;speed=0;}
      run.distance=loopDistance(0,run.distance+travel,route.length);
      const q=cityBusPoseAt(route,run.distance);run.x=q.x;
      run.vehicle={...v,progress:q.progress,offset:roadOffset(q.x,q.progress),poseYaw:q.yaw,direction:Math.cos(q.yaw)<0?-1:1,speed,acceleration:(speed-v.speed)/STEP,braking:speed<v.speed-.01||speed<.2};
    }
  }
}
