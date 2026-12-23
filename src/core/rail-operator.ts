import { cityStationPair,cityTrainPose,CITY_TRAIN_SERVICES, type CityTrainPose } from './city-station.ts';
import type { StationWalkPose } from './station-walking.ts';

export type RailKind='train'|'tram'|'metro';
export interface RailStop { name:string;x:number }
export interface RailLine {
  id:string;kind:RailKind;cityId:number;side:-1|1;track:number;progress:number;y:number;length:number;limit:number;stops:RailStop[];
}
export interface RailPose {x:number;progress:number;y:number;yaw:number;direction:1|-1;length:number;doors:number}
export function mainRailLine(cityId=0,track=1):RailLine {
  const pair=cityStationPair(cityId),service=CITY_TRAIN_SERVICES[track-1]??CITY_TRAIN_SERVICES[0],train=cityTrainPose(cityId,0,service.seed);
  return {id:`rail:${cityId}:${service.track}`,kind:'train',cityId,side:-1,track:service.track,progress:train.progress,y:train.y,length:train.length,limit:80,
    stops:[{name:pair.west.name,x:(pair.west.left+pair.west.right)/2},{name:pair.east.name,x:(pair.east.left+pair.east.right)/2}]};
}
/** A fixed-step, reversable train controller. Movement stays on its exclusive
 * route, stops at authorities and never moves while passenger doors are open. */
export class RailOperator {
  x:number;speed=0;direction:1|-1=1;doors=1;doorTarget=1;nextIndex=0;
  elapsed=0;dwell=0;departed=0;scheduled=0;stopsServed=0;trips=0;notice='Boarding · close doors to depart';
  readonly line:RailLine;
  constructor(line:RailLine){
    this.line=line;this.x=line.stops[0].x;this.direction=line.stops[1].x>this.x?1:-1;
  }
  snapshot(){return {id:this.line.id,x:this.x,direction:this.direction,nextIndex:this.nextIndex,doors:this.doors,doorTarget:this.doorTarget,elapsed:this.elapsed,dwell:this.dwell,departed:this.departed,scheduled:this.scheduled,stopsServed:this.stopsServed,trips:this.trips};}
  restore(s:ReturnType<RailOperator['snapshot']>){
    const xs=this.line.stops.map(stop=>stop.x);
    if(s.id!==this.line.id||s.nextIndex<0||s.nextIndex>=xs.length||s.x<Math.min(...xs)-.06||s.x>Math.max(...xs)+.06)return false;
    this.x=s.x;this.direction=s.direction;this.nextIndex=s.nextIndex;this.speed=0;
    this.doors=this.atStop?s.doors:0;this.doorTarget=this.atStop?s.doorTarget:0;this.elapsed=s.elapsed;
    this.dwell=s.dwell;this.departed=s.departed;this.scheduled=s.scheduled;this.stopsServed=s.stopsServed;this.trips=s.trips;
    this.notice='Saved service restored · stationary';return true;
  }
  get next(){return this.line.stops[this.nextIndex];}
  get remaining(){return Math.abs(this.next.x-this.x);}
  get atStop(){return this.remaining<.06&&this.speed<.05;}
  get signal(){return this.doorTarget>0||this.doors>.001||this.atStop?'STOP':this.remaining<Math.max(28,this.speed*this.speed/2.5+15)?'CAUTION':'CLEAR';}
  get pose():RailPose{return {x:this.x,progress:this.line.progress,y:this.line.y,yaw:-this.direction*Math.PI/2,direction:this.direction,length:this.line.length,doors:this.doors};}
  toggleDoors():boolean{
    if(!this.atStop){this.notice='Stop at the platform before opening doors';return false;}
    if(this.doorTarget===0){this.doorTarget=1;this.dwell=0;this.notice='Passenger exchange';this.stopsServed++;return true;}
    if(this.dwell<3){this.notice='Wait for passenger exchange';return false;}
    this.doorTarget=0;this.notice='Doors closing';return true;
  }
  step(dt:number,throttle:number,brake:number){
    if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);this.elapsed+=dt;
    this.doors=Math.max(0,Math.min(1,this.doors+(this.doorTarget===1?1:-1)*dt/1.1));
    if(this.doorTarget||this.doors>0){this.speed=0;if(this.doors===1)this.dwell+=dt;return;}
    if(this.atStop&&this.dwell>=3){
      const last=this.nextIndex;
      let next=last+Math.sign(this.direction*(this.line.stops.at(-1)!.x-this.line.stops[0].x));
      if(next<0||next>=this.line.stops.length){this.direction=this.direction===1?-1:1;next=last+Math.sign(this.direction*(this.line.stops.at(-1)!.x-this.line.stops[0].x));this.trips++;}
      this.nextIndex=next;this.dwell=0;this.departed=this.elapsed;this.scheduled=this.elapsed+Math.abs(this.next.x-this.x)/(this.line.limit/3.6*.65)+10;this.notice='Signal clear · proceed';
    }
    const a=brake>0?-Math.min(1,brake)*1.8:throttle>0?Math.min(1,throttle)*.9:-.09;
    const authority=Math.sqrt(2*1.25*Math.max(0,this.remaining));
    const max=Math.min(this.line.limit/3.6,authority);
    this.speed=Math.min(max,Math.max(0,this.speed+a*dt));
    const travel=Math.min(this.remaining,this.speed*dt);
    this.x+=this.direction*travel;
    if(this.remaining<.06){this.x=this.next.x;this.speed=0;this.notice='Open doors at the platform';}
  }
  camera(view:Pick<StationWalkPose,'yaw'|'pitch'>={yaw:this.pose.yaw,pitch:0}):StationWalkPose {
    return {...view,x:this.x+this.direction*(this.line.length/2-1.6),progress:this.line.progress,y:this.line.y-.85};
  }
  trainPose():CityTrainPose{
    const service=CITY_TRAIN_SERVICES[this.line.track-1];
    return {...this.pose,id:`city-train:${this.line.cityId}:${service.seed}`,cityId:this.line.cityId,track:this.line.track,type:service.type,stoppedAt:this.atStop?(this.nextIndex===0?-1:1):undefined};
  }
}
