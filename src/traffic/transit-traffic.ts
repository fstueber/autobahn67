import { interchangeSignalPhase } from '../core/interchange.ts';
import { LANE_WIDTH, STEP } from '../core/driving.ts';
import { ruralAt, ruralRoute, ruralDrivingOffset, ruralWorldX, ruralSpeedLimit, ruralSignalPhase, ruralSignalStops, advanceRuralProgress } from '../core/rural-road.ts';
import { motorwayLimit } from '../core/regulations.ts';
import { BusService, type BusPose, type BusStop } from '../core/transit.ts';
import { BUS_PROFILE } from '../core/vehicle.ts';
import { advanceDriver, driverAcceleration, weatherDriver, type DriverProfile, type Leader } from './driver.ts';
import { VEHICLE_LENGTH, VEHICLE_WIDTH } from './vehicle-types.ts';
import type { TrafficPlayer, TrafficVehicle } from './traffic.ts';

export const MAX_TRANSIT_TRAFFIC=4;
export const TRANSIT_LINES=[{line:'201',first:0,offset:0},{line:'202',first:1,offset:120}] as const;
export const TRANSIT_HEADWAY=600;
const PROFILE:DriverProfile={desiredSpeed:90/3.6,acceleration:.85,comfortableBraking:1.9,headway:2,minimumGap:3,emergencyBraking:5};
export interface TransitArrival {line:string;target:string;eta:number}
export interface TransitRun {vehicle:TrafficVehicle;service:BusService;finished:boolean;end:number;yieldTime:number}

/** Continuous forward routes on the existing motorway and rural bypass network. */
export function transitOffset(progress:number):number {
  const r=ruralAt(progress);return r?ruralDrivingOffset(progress,r):LANE_WIDTH;
}
export function transitPose(vehicle:TrafficVehicle):BusPose {
  const p=vehicle.progress;
  return {x:ruralWorldX(p,vehicle.offset),progress:p,y:BUS_PROFILE.spawnY,yaw:vehicle.poseYaw??0,speed:vehicle.speed};
}
function yawAt(p:number):number {
  return -Math.atan2(ruralWorldX(p+.1,transitOffset(p+.1))-ruralWorldX(p-.1,transitOffset(p-.1)),.2);
}
export function transitMotorway(v:TrafficVehicle):boolean {return Math.abs(v.offset-LANE_WIDTH)<2.5;}

/** Fixed-step scheduled services, independent of the selected player vehicle and rendering. */
export class TransitTraffic {
  /** Keep the final doors open for a human passenger instead of retiring the bus. */
  passengerId?:string;
  private active:TransitRun[]=[];
  private due:number[]=TRANSIT_LINES.map(l=>l.offset);
  private serial=0;
  get runs():readonly TransitRun[]{return this.active;}
  get vehicles():TrafficVehicle[]{return this.active.map(r=>r.vehicle);}
  get motorway():TrafficVehicle[]{return this.vehicles.filter(transitMotorway);}
  reportContact(id:string):void {const run=this.active.find(r=>r.vehicle.id===id);if(run)run.yieldTime=2;}
  arrivals(stop:BusStop):TransitArrival[]{
    return this.active.flatMap(r=>{
      if(r.finished)return [];
      const eta=r.service.eta(stop,transitPose(r.vehicle));
      if(eta===undefined)return [];
      const index=r.service.stops.findIndex(s=>s.id===stop.id);
      const previousDeparture=index>r.service.index?r.service.tripStart+150+(index-1)*360+10:0;
      const travelAfterHold=index>r.service.index?Math.abs(stop.progress-r.service.stops[index-1].progress)/14:0;
      // Actual buses only. A future stop cannot precede a scheduled hold at its predecessor.
      const estimate=eta===0?0:Math.max(eta,Math.ceil((previousDeparture-r.service.elapsed+travelAfterHold)/60));
      return [{line:r.service.line,target:r.service.target,eta:estimate}];
    }).sort((a,b)=>a.eta-b.eta||a.line.localeCompare(b.line));
  }
  step(time:number,player:TrafficPlayer|undefined,traffic:readonly TrafficVehicle[],risk=0,blockedVillage?:number):void {
    // Finished buses continue out of the visible world before retiring.
    this.active=this.active.filter(r=>!r.finished||r.vehicle.progress<r.end||!!player&&Math.abs(player.progress-r.vehicle.progress)<900);
    TRANSIT_LINES.forEach((line,i)=>{
      if(time+1e-6<this.due[i]||this.active.length>=MAX_TRANSIT_TRAFFIC)return;
      const progress=ruralRoute(line.first).exit-400;
      if(player&&Math.abs(player.progress-progress)<900)return;
      if([...traffic,...this.vehicles].some(v=>Math.abs(v.progress-progress)<45&&Math.abs(v.offset-LANE_WIDTH)<3))return;
      const id=`transit:${line.line}:${this.serial++}`;
      const service=new BusService(line.first,line.line,id);
      this.active.push({vehicle:{id,kind:'bus',direction:1,lane:0,progress,offset:transitOffset(progress),poseYaw:yawAt(progress),speed:0,color:line.line==='201'?0x187d91:0xa85132,profile:PROFILE,acceleration:0,braking:false},service,finished:false,end:ruralRoute(line.first+2).merge+1200,yieldTime:0});
      this.due[i]=time+TRANSIT_HEADWAY;
    });
    this.active.sort((a,b)=>b.vehicle.progress-a.vehicle.progress);
    for(const run of this.active){
      const v=run.vehicle,s=run.service,p=v.progress,stop=s.next;
      const pose=transitPose(v);
      if(!run.finished){
        if(!s.held&&atTarget(pose,stop))s.toggle(pose);
        if(s.doors&&!s.busy&&s.elapsed>=s.scheduled+10&&!(v.id===this.passengerId&&s.index===s.stops.length-1))s.toggle(pose);
        s.step(STEP,pose);
        if(s.completed>0)run.finished=true;
      }
      if(s.held){run.vehicle={...v,speed:0,acceleration:0,braking:true};continue;}
      const r=ruralAt(p),ahead=ruralAt(p+Math.max(25,v.speed*3));
      const limit=Math.min(r?ruralSpeedLimit(p,r):motorwayLimit(p,1)??100,ahead?ruralSpeedLimit(p+Math.max(25,v.speed*3),ahead):100);
      const profile=weatherDriver({...PROFILE,desiredSpeed:Math.min(PROFILE.desiredSpeed,limit/3.6)},risk);
      let leader:Leader|undefined,maxDistance=Infinity;
      const add=(gap:number,speed:number,clearance=profile.minimumGap)=>{
        if(!leader||gap<leader.gap)leader={gap,speed};maxDistance=Math.min(maxDistance,Math.max(0,gap-clearance));
      };
      for(const other of [...traffic,...this.vehicles]){
        const delta=other.progress-p;
        if(other.id===v.id||delta<0||delta>200||other.groundY!==undefined&&Math.abs(other.groundY)>1)continue;
        if(Math.abs(other.offset-transitOffset(other.progress))<VEHICLE_WIDTH.bus/2+VEHICLE_WIDTH[other.kind]/2+.45)
          add(delta-6-VEHICLE_LENGTH[other.kind]/2,other.direction*other.speed);
      }
      if(player&&player.progress>=p&&player.progress-p<200&&Math.abs(player.offset-transitOffset(player.progress))<1.275+(player.halfWidth??1.25)+.45)
        add(player.progress-p-6-(player.halfLength??2.3),player.speed);
      if(r&&interchangeSignalPhase(time,r.id,true)!=='green'){
        const gap=r.exit+480-p-16;if(gap>=0)add(gap+profile.minimumGap,0);
      }
      if(r&&(blockedVillage===r.id||r.signal!==undefined&&ruralSignalStops(ruralSignalPhase(time,r.id)))){
        const gap=r.village-p-14;if(gap>=0)add(gap+profile.minimumGap,0);
      }
      // Do not enter the taper with a fast approaching vehicle behind.
      if(r&&p>=r.merge-350&&p<=r.merge-140){
        const conflict=[...traffic,...this.motorway].some(o=>o.id!==v.id&&o.direction===1&&Math.abs(o.offset-LANE_WIDTH)<3&&o.progress>r.merge-240&&o.progress<r.merge+35);
        const playerConflict=player&&Math.abs(player.offset-LANE_WIDTH)<3&&player.progress>r.merge-240&&player.progress<r.merge+35;
        if(conflict||playerConflict)add(r.merge-140-p+profile.minimumGap,0);
      }
      if(!run.finished){const remaining=Math.max(0,s.next.progress-p);add(remaining+profile.minimumGap,0);}
      run.yieldTime=Math.max(0,run.yieldTime-STEP);
      const acceleration=run.yieldTime>0?-profile.emergencyBraking:driverAcceleration(profile,v.speed,leader);
      const motion=advanceDriver(v.speed,acceleration),distance=Math.min(motion.distance,maxDistance);
      let next=r?advanceRuralProgress(p,distance,r):p+distance;
      if(!run.finished)next=Math.min(next,s.next.progress);
      let speed=distance<motion.distance?Math.min(motion.speed,distance/STEP):motion.speed;
      // IDM asymptotically approaches a stationary stop; snap only the final centimetres.
      if(!run.finished&&s.next.progress-next<.08&&speed<.3){next=s.next.progress;speed=0;}
      run.vehicle={...v,progress:next,offset:transitOffset(next),poseYaw:yawAt(next),speed,acceleration:(speed-v.speed)/STEP,braking:speed<v.speed-.01||speed<.2};
    }
  }
}
function atTarget(p:BusPose,s:BusStop):boolean {return Math.abs(p.progress-s.progress)<.1&&p.speed<.3;}
