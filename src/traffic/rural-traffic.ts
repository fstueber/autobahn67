import { interchangeSignalPhase } from '../core/interchange.ts';
import { STEP, LANE_WIDTH } from '../core/driving.ts';
import { ruralAt, advanceRuralProgress, ruralCenter, ruralDrivingOffset, ruralLocalOffset, ruralSpeedLimit, ruralSignalPhase, ruralSignalStops, ruralWorldX, RURAL_LOCAL_MARGIN, type RuralRoute } from '../core/rural-road.ts';
import { advanceDriver, driverAcceleration, weatherDriver, type Leader, type DriverProfile } from './driver.ts';
import { VEHICLE_LENGTH, VEHICLE_WIDTH } from './vehicle-types.ts';
import type { TrafficVehicle, TrafficPlayer } from './traffic.ts';

const MAX_TRANSFERS = 4;
const MAX_LOCAL = 4;
export const MAX_RURAL_TRAFFIC = MAX_TRANSFERS + MAX_LOCAL;
const half = (v:TrafficVehicle) => VEHICLE_LENGTH[v.kind]/2;
const LOCAL_PROFILE:DriverProfile = {desiredSpeed:80/3.6,acceleration:1.5,comfortableBraking:2.3,headway:1.6,minimumGap:2.5,emergencyBraking:7};
const TRACTOR_PROFILE:DriverProfile = {...LOCAL_PROFILE,desiredSpeed:32/3.6,acceleration:.65,headway:2,emergencyBraking:5};
interface Visit {car:TrafficVehicle;route:RuralRoute;merging:boolean;yieldTime:number;local?:true}
function path(p:number,r:RuralRoute,d:1|-1):number {return d===1?ruralDrivingOffset(p,r):ruralLocalOffset(p,r,d);}
function poseYaw(p:number,r:RuralRoute,d:1|-1):number {
  const a=Math.max(r.exit,p-.1),b=Math.min(r.merge,p+.1);
  return -Math.atan2(ruralWorldX(b,path(b,r,d))-ruralWorldX(a,path(a,r,d)),b-a)+(d===-1?Math.PI:0);
}

/** Separate bounded local population; transferred cars keep their motorway identity. */
export class RuralTraffic {
  private visits:Visit[]=[];
  private lastExit=new Map<number,number>();
  private lastLocal=new Map<string,number>();
  private serial=0;
  get vehicles():TrafficVehicle[]{return this.visits.map(v=>v.car);}
  get merging():TrafficVehicle[]{return this.visits.filter(v=>v.merging).map(v=>v.car);}
  get transferCount():number{return this.visits.filter(v=>!v.local).length;}
  clearNear(p:number){this.visits=this.visits.filter(v=>Math.abs(v.car.progress-p)>20);}
  reportContact(id:string){const v=this.visits.find(v=>v.car.id===id);if(v)v.yieldTime=2;}

  private populateLocal(player:TrafficPlayer|undefined,time:number,buses:readonly TrafficVehicle[]):void {
    if(!player)return;
    const r=ruralAt(player.progress);if(!r||Math.abs(player.offset-ruralCenter(player.progress,r))>14||player.offset<12)return;
    const start=r.exit+RURAL_LOCAL_MARGIN,end=r.merge-RURAL_LOCAL_MARGIN;
    for(const [key,direction,kind,lead,interval] of [
      ['oncoming',-1,'sedan',650,19],['tractor',1,'tractor',300,75],
    ] as const){
      if(this.visits.filter(v=>v.local).length>=MAX_LOCAL)break;
      const id=`${r.id}:${key}`;
      if(time-(this.lastLocal.get(id)??-Infinity)<interval)continue;
      if(kind==='tractor'&&this.visits.some(v=>v.local&&v.route.id===r.id&&v.car.kind==='tractor'))continue;
      if(direction===-1&&this.visits.filter(v=>v.local&&v.car.direction===-1).length>=3)continue;
      const p=Math.max(start+12,Math.min(end-12,player.progress+lead));
      // Keep spawn outside immediate player and vehicle clearance; no local car enters a motorway ramp.
      if(p-player.progress<160||Math.abs(p-(r.roundabout??Infinity))<55||Math.abs(p-(r.signal??Infinity))<50)continue;
      if(buses.some(v=>Math.abs(v.progress-p)<65)||this.visits.some(v=>v.route.id===r.id&&Math.abs(v.car.progress-p)<65))continue;
      const profile=kind==='tractor'?TRACTOR_PROFILE:LOCAL_PROFILE;
      const car:TrafficVehicle={id:`rural-local:${r.id}:${this.serial++}`,kind,direction,lane:0,progress:p,offset:path(p,r,direction),poseYaw:poseYaw(p,r,direction),speed:Math.min(profile.desiredSpeed,ruralSpeedLimit(p,r)/3.6),color:kind==='tractor'?0x477b39:[0xb9c1c8,0x315b91,0xa62b30][this.serial%3],profile,acceleration:0,braking:false};
      this.visits.push({car,route:r,merging:false,yieldTime:0,local:true});this.lastLocal.set(id,time);
    }
  }
  step(player:TrafficPlayer|undefined,motorway:readonly TrafficVehicle[],time:number,risk:number,center:number,blockedVillage?:number, buses:readonly TrafficVehicle[]=[]):{taken:Set<string>;merged:TrafficVehicle[]} {
    const taken=new Set<string>(),merged:TrafficVehicle[]=[];
    this.visits=this.visits.filter(v=>v.car.progress>=center-240&&v.car.progress<=center+860);
    const routeId=ruralAt(center)?.id??Math.floor((center-1800)/4800);
    for(const id of this.lastExit.keys())if(Math.abs(id-routeId)>2)this.lastExit.delete(id);
    for(const id of this.lastLocal.keys())if(Math.abs(Number(id.split(':')[0])-routeId)>2)this.lastLocal.delete(id);
    if(this.transferCount<MAX_TRANSFERS){
      const candidate=motorway.find(v=>{const r=ruralAt(v.progress);return r&&v.progress-r.exit<2&&v.direction===1&&v.lane===0&&!v.change&&!v.skid&&!v.breakdown&&v.kind!=='truck'&&v.kind!=='tractor'&&time-(this.lastExit.get(r.id)??-Infinity)>28&&(!player||Math.abs(v.progress-player.progress)>18||Math.abs(v.offset-player.offset)>4);});
      if(candidate){const route=ruralAt(candidate.progress)!;this.lastExit.set(route.id,time);taken.add(candidate.id);this.visits.push({car:candidate,route,merging:false,yieldTime:0});}
    }
    this.populateLocal(player,time,buses);
    // Front-to-back in each direction, so the follower sees the leader's updated position.
    this.visits.sort((a,b)=>b.car.direction-a.car.direction||a.car.direction*(b.car.progress-a.car.progress));
    const retired=new Set<string>();
    for(const visit of this.visits){
      const {car,route}=visit;
      const p=car.progress,d=car.direction,gate=route.merge-140;
      const end=visit.local?(d===1?route.merge-RURAL_LOCAL_MARGIN:route.exit+RURAL_LOCAL_MARGIN):route.merge;
      const nearMerge=(other:TrafficVehicle)=>other.direction===1&&(other.lane===0||other.change?.target===0)&&other.progress>gate-180&&other.progress<route.merge+60;
      const playerMerge=player&&Math.abs(player.offset-LANE_WIDTH)<4&&player.progress>gate-180&&player.progress<route.merge+60;
      if(!visit.local&&!visit.merging&&p>=gate-.05&&motorway.length<48&&!playerMerge&&![...motorway,...buses.filter(b=>Math.abs(b.offset-LANE_WIDTH)<3)].some(nearMerge)&&!this.visits.some(v=>v!==visit&&v.merging))visit.merging=true;
      const limit=Math.min(ruralSpeedLimit(p,route),ruralSpeedLimit(p+d*Math.max(25,car.speed*3),route));
      const profile=weatherDriver({...car.profile,desiredSpeed:Math.min(car.profile.desiredSpeed,limit/3.6)},risk);
      let leader:Leader|undefined,maxDistance=Infinity;
      const add=(gap:number,speed:number,clearance=2)=>{if(!leader||gap<leader.gap)leader={gap,speed};maxDistance=Math.min(maxDistance,Math.max(0,gap-clearance));};
      for(const other of this.visits){if(other===visit||retired.has(other.car.id)||other.route.id!==route.id||other.car.direction!==d||d*(other.car.progress-p)<=0)continue;add(d*(other.car.progress-p)-half(car)-half(other.car),other.car.speed);}
      for(const bus of buses){if(d*(bus.progress-p)>0&&ruralAt(bus.progress)?.id===route.id&&Math.abs(bus.offset-path(bus.progress,route,d))<3)add(d*(bus.progress-p)-half(car)-half(bus),d*bus.speed);}
      if(player&&ruralAt(player.progress)?.id===route.id&&d*(player.progress-p)>=0&&Math.abs(player.offset-path(player.progress,route,d))<VEHICLE_WIDTH[car.kind]/2+(player.halfWidth??1.25)){
        add(d*(player.progress-p)-half(car)-(player.halfLength??2.3),d*player.speed);
      }
      if(!visit.local&&d===1&&interchangeSignalPhase(time,route.id,true)!=='green'){
        const gap=route.exit+480-p-10-half(car);if(gap>=0)add(gap,0,1);
      }
      if(blockedVillage===route.id || (route.signal!==undefined&&ruralSignalStops(ruralSignalPhase(time,route.id)))){const gap=d*(route.village-p)-8-half(car);if(gap>=0)add(gap,0,1);}
      if(!visit.local&&!visit.merging){const gap=gate-p;if(gap>=0)add(gap+profile.minimumGap,0,profile.minimumGap);}
      visit.yieldTime=Math.max(0,visit.yieldTime-STEP);
      const acc=visit.yieldTime>0?-profile.emergencyBraking:driverAcceleration(profile,car.speed,leader),motion=advanceDriver(car.speed,acc);
      const distance=Math.max(0,Math.min(motion.distance,maxDistance,d*(end-p))),next=d===1&&!visit.local?Math.min(end,advanceRuralProgress(p,distance,route)):p+d*distance;
      const speed=distance<motion.distance?Math.min(motion.speed,distance/STEP):motion.speed;
      visit.car={...car,progress:next,offset:path(next,route,d),speed,poseYaw:poseYaw(next,route,d),acceleration:(speed-car.speed)/STEP,braking:speed<car.speed-.01||speed<.2};
      if(d*(end-next)<=1e-6){if(visit.local)retired.add(car.id);else merged.push({...visit.car,poseYaw:undefined,offset:LANE_WIDTH,cooldown:5});}
    }
    this.visits=this.visits.filter(v=>!retired.has(v.car.id)&&!merged.some(m=>m.id===v.car.id));
    return {taken,merged};
  }
}
