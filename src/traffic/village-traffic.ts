import { STEP, roadSlope } from '../core/driving.ts';
import { ruralAt, ruralCenter, ruralWorldX, ruralSignalPhase, villageSideSignalPhase, VILLAGE_PARKING_OFFSET, VILLAGE_SIDE_REACH, type RuralRoute } from '../core/rural-road.ts';
import type { Pedestrian } from './pedestrians.ts';
import type { TrafficPlayer, TrafficVehicle } from './traffic.ts';

// One crossing visitor and two parked vehicles, in the currently active village.
export const MAX_VILLAGE_TRAFFIC = 3;
export const MAX_VILLAGE_PEDESTRIANS = 4;
const PROFILE = { desiredSpeed: 6, acceleration: 1.5, comfortableBraking: 2.5, headway: 2, minimumGap: 2, emergencyBraking: 6 };
const STOP = 10;
const END = VILLAGE_SIDE_REACH-3;
const ROAD_CLEARANCE = 8;
function makeCar(id:string,progress:number,offset:number,yaw:number,direction:1|-1,color:number):TrafficVehicle {
  return {id,progress,offset,poseYaw:yaw,direction,kind:'sedan',lane:0,speed:0,color,profile:PROFILE,acceleration:0,braking:false};
}
export function villageParkedCars(r:RuralRoute):TrafficVehicle[] {
  return ([1,-1] as const).map(side=>{
    const p=r.village-side*100;
    return makeCar(`village:${r.id}:parked:${side}`,p,ruralCenter(p,r)+side*VILLAGE_PARKING_OFFSET,-Math.atan(roadSlope(p))+(side===-1?Math.PI:0),side,side===1?0x9a5145:0x7899ac);
  });
}
/** A conservative two-way approach check. Cars at the red stop line do not
 * prevent side traffic from crossing; moving or encroaching vehicles do. */
export function villageCrossingClear(r:RuralRoute,vehicles:readonly TrafficVehicle[],player?:TrafficPlayer,signalRed=false):boolean {
  const clear=(p:number,o:number,speed:number,d:1|-1)=>{
    if(Math.abs(o-ruralCenter(p,r))>6)return true;
    const delta=d*(r.village-p);
    if(Math.abs(delta)<ROAD_CLEARANCE)return false;
    if(delta<0)return true;
    if(signalRed&&speed<.25&&delta>=ROAD_CLEARANCE)return true;
    return delta>Math.max(65,Math.abs(speed)*6);
  };
  return vehicles.every(v=>clear(v.progress,v.offset,v.speed,v.direction))&&(!player||clear(player.progress,player.offset,Math.abs(player.speed),player.speed<0?-1:1)&&clear(player.progress,player.offset,Math.abs(player.speed),player.speed<0?1:-1));
}
interface Crossing {car:TrafficVehicle; lateral:number; side:1|-1; admitted:boolean; hold:number}
export class VillageTraffic {
  private route:RuralRoute|undefined;
  private crossing:Crossing|undefined;
  private parked:TrafficVehicle[]=[];
  private walkers:Pedestrian[]=[];
  private serial=0;
  private cooldown=0;
  get vehicles():TrafficVehicle[]{return [...this.parked,...(this.crossing?[this.crossing.car]:[])];}
  get pedestrians():readonly Pedestrian[]{return this.walkers;}
  get blockedRoute():number|undefined{return this.crossing?.admitted&&Math.abs(this.crossing.lateral)<ROAD_CLEARANCE?this.route?.id:undefined;}
  clearNear(p:number){if(this.route&&Math.abs(p-this.route.village)<220){this.crossing=undefined;this.cooldown=2;}}
  reportContact(id:string){if(this.crossing?.car.id===id)this.crossing.hold=1.5;}
  step(player:TrafficPlayer|undefined,vehicles:readonly TrafficVehicle[],time:number,risk:number,garageAccess?:number):void {
    const r=player&&ruralAt(player.progress);
    const active=r&&Math.abs(player.progress-r.village)<360&&Math.abs(player.offset-ruralCenter(player.progress,r))<40?r:undefined;
    if(active?.id!==this.route?.id){this.route=active;this.crossing=undefined;this.parked=active?villageParkedCars(active):[];this.walkers=[];this.cooldown=0;}
    if(!active||!player)return;
    this.cooldown=Math.max(0,this.cooldown-STEP);
    if(!this.crossing&&this.cooldown===0&&garageAccess!==active.id){
      const side:1|-1=this.serial%2===0?1:-1,p=active.village-side*1.8;
      const lateral=-side*END,offset=ruralCenter(p,active)+lateral;
      if(Math.abs(player.progress-p)>8||Math.abs(player.offset-offset)>7){
        const car=makeCar(`village:${active.id}:cross:${this.serial++}`,p,offset,-side*Math.PI/2,side,0x577d97);
        this.crossing={car,lateral,side,admitted:false,hold:0};
      }
    }
    const v=this.crossing;
    if(v){
      const p=v.car.progress,signal=active.signal!==undefined,red=signal&&ruralSignalPhase(time,active.id)==='red';
      const green=!signal||villageSideSignalPhase(time,active.id)==='green';
      if(!v.admitted&&green&&v.side*v.lateral>=-STOP-.05&&villageCrossingClear(active,vehicles,player,red))v.admitted=true;
      const target=v.admitted?END:-STOP;
      const remaining=target-v.side*v.lateral;
      const playerAlong=v.side*(player.offset-v.car.offset);
      const playerBlocks=Math.abs(player.progress-p)<3.2&&playerAlong>=-2&&playerAlong<8;
      v.hold=Math.max(0,v.hold-STEP);
      const available=playerBlocks?Math.min(remaining,Math.max(0,playerAlong-5)):remaining;
      const desired=v.hold>0?0:Math.min(PROFILE.desiredSpeed*(1-.35*Math.max(0,Math.min(1,risk))),Math.sqrt(2*PROFILE.comfortableBraking*Math.max(0,available)));
      const scale=Math.hypot(1,roadSlope(p));
      const speed=Math.max(0,Math.min(desired,v.car.speed+PROFILE.acceleration*STEP));
      const moved=Math.min(Math.max(0,available),speed*STEP/scale);
      v.lateral+=v.side*moved;
      v.car={...v.car,offset:ruralCenter(p,active)+v.lateral,speed,acceleration:(speed-v.car.speed)/STEP,braking:speed<v.car.speed||speed<.1};
      if(v.side*v.lateral>=END-1e-4){this.crossing=undefined;this.cooldown=12;}
    }
    // Four deterministic sidewalk walkers. Stay on one block, away from the
    // junction, shelter, parking bays and carriageway. Animation uses sim time.
    this.walkers=Array.from({length:MAX_VILLAGE_PEDESTRIANS},(_,i)=>{
      const side=i%2===0?1:-1,block=i<2?-1:1;
      const phase=((time*1.25+i*23)%116+116)%116;
      const distance=phase<58?phase:116-phase;
      const p=active.village+block*(18+distance),dir=block*(phase<58?1:-1);
      const o=ruralCenter(p,active)+side*5.15;
      const a=p-.1,b=p+.1;
      const yaw=-Math.atan2(ruralWorldX(b,ruralCenter(b,active)+side*5.15)-ruralWorldX(a,ruralCenter(a,active)+side*5.15),b-a)+(dir<0?Math.PI:0);
      return {id:`village:${active.id}:walker:${i}`,progress:p,x:ruralWorldX(p,o),yaw,moving:true,stride:time*1.25,color:[0x326a91,0xb17442,0x698660,0x9b606f][i]};
    });
  }
}
