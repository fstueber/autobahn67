import { roadOffset } from './driving.ts';
import { ruralCenter, ruralRoute, ruralWorldX, type RuralRoute } from './rural-road.ts';
import { destinationNames } from './navigation.ts';
import type { Pedestrian } from '../traffic/pedestrians.ts';
export const BUS_CAPACITY=75;
export const BUS_LINE='201';
export interface BusStop { id:string; name:string; village:string; progress:number; x:number; curbX:number; yaw:number; direction:1|-1; routeId:number }
/** Stops are on the travel lane, not in the existing short car parking bays. */
export function busStop(r:RuralRoute,direction:1|-1):BusStop {
  const progress=r.village+direction*76;
  const world=(p:number,o:number)=>ruralWorldX(p,ruralCenter(p,r)+o);
  const yaw=-Math.atan2(world(progress+.5,0)-world(progress-.5,0),1)+(direction===-1?Math.PI:0);
  const village=destinationNames(r).village;
  return {id:`${r.id}:${direction}`,name:`${village} Zentrum`,village,progress,x:world(progress,direction*2),curbX:world(progress,direction*5.2),yaw,direction,routeId:r.id};
}
export function lineStops(first=0,direction:1|-1=1):BusStop[]{
  const ids=[first,first+1,first+2]; if(direction===-1)ids.reverse();
  return ids.map(id=>busStop(ruralRoute(id),direction));
}
export interface BusPose { x:number; progress:number; y:number; yaw:number; speed:number }
export function atBusStop(p:BusPose,s:BusStop):boolean {
  return Math.abs(p.progress-s.progress)<=3 && Math.abs(roadOffset(p.x,p.progress)-roadOffset(s.x,s.progress))<=.65 && p.y>1 && p.y<2.8 && Math.cos(p.yaw-s.yaw)>.985 && p.speed<=.3;
}
export interface Rider {id:string; destination:number; color:number}
interface Transfer { rider:Rider; boarding:boolean; elapsed:number }
const COLORS=[0x326a91,0xb17442,0x77598e,0x4d8b63,0xa34f58];
const TRANSFER_SECONDS=2.2;
function curbAt(s:BusStop,p:number):number {const r=ruralRoute(s.routeId);return ruralWorldX(p,ruralCenter(p,r)+s.direction*5.2);}
/** One active player service. Only real pending stops have an ETA. */
export class BusService {
  readonly capacity=BUS_CAPACITY;
  stops:BusStop[];
  readonly line:string;
  private readonly first:number;
  private readonly riderPrefix:string;
  index=0; elapsed=0; tripStart=0; direction:1|-1=1; doors=false; doorPosition=0;
  served=false; completed=0; transported=0; missed=0; onTime=0; delay=0;
  readonly riders:Rider[]=[];
  private queue:Rider[]=[];
  private transfer:Transfer|undefined;
  private alight:Rider[]=[];
  private dwell=0;
  private serial=0;
  private departing:{person:Pedestrian;age:number;direction:1|-1;stop:BusStop}[]=[];
  get next():BusStop {return this.stops[this.index];}
  get target():string {return this.stops[this.stops.length-1].village;}
  get held():boolean {return this.doors||this.doorPosition>0;}
  get busy():boolean {return this.doors && (!this.served||!!this.transfer);}
  get scheduled():number {return this.tripStart+150+this.index*360;}
  get waiting():number {return this.queue.length+(this.transfer?.boarding?1:0);}
  constructor(first=0,line=BUS_LINE,riderPrefix="player") {
    this.first=first;this.line=line;this.riderPrefix=riderPrefix;this.stops=lineStops(first);this.prepare();
  }
  resumeProgress(s:{index:number;elapsed:number;completed:number;transported:number;onTime:number;missed:number;delay:number;direction:1|-1;tripStart:number;scheduled:number;sequence:number;riders:Rider[]}){
    this.direction=s.direction;this.stops=lineStops(this.first,this.direction);
    this.index=Math.min(s.index,this.stops.length-1);this.elapsed=s.elapsed;this.tripStart=s.tripStart;
    this.completed=s.completed;this.transported=s.transported;this.onTime=s.onTime;this.missed=s.missed;this.delay=s.delay;
    this.riders.splice(0,this.riders.length,...s.riders.filter(r=>r.destination<this.stops.length).slice(0,this.capacity));
    this.serial=this.transported+100;this.prepare();
  }
  saveProgress(){return {index:this.index,elapsed:this.elapsed,completed:this.completed,transported:this.transported,onTime:this.onTime,missed:this.missed,delay:this.delay,direction:this.direction,tripStart:this.tripStart,scheduled:this.scheduled,sequence:0,riders:this.riders.map(r=>({...r})),region:this.first};}
  private prepare():void {
    this.served=false;this.dwell=0;this.queue=[];
    if(this.index===this.stops.length-1)return;
    for(let i=0;i<3+(this.next.routeId%3+3)%3;i++)this.queue.push({id:`${this.riderPrefix}-rider-${this.serial++}`,destination:Math.min(this.stops.length-1,this.index+1+i%2),color:COLORS[i%COLORS.length]});
  }
  toggle(p:BusPose):string {
    if(this.doors){if(this.busy)return 'Passenger exchange in progress';this.doors=false;return 'Doors closing';}
    if(this.doorPosition>0)return 'Doors closing';
    if(!atBusStop(p,this.next))return 'Stop at the marked bus stop, aligned with the kerb';
    this.doors=true;this.dwell=0;this.delay=this.elapsed-this.scheduled;
    if(Math.abs(this.delay)<=60)this.onTime++;
    this.alight=this.riders.filter(r=>r.destination<=this.index);
    return 'Doors opening';
  }
  resetAfterRecovery():void {this.doors=false;this.doorPosition=0;if(this.transfer?.boarding)this.queue.unshift(this.transfer.rider);this.transfer=undefined;this.alight=[];if(this.served)this.advance();}
  step(dt:number,p:BusPose):void {
    if(!Number.isFinite(dt)||dt<=0)return; dt=Math.min(.1,dt);this.elapsed+=dt;
    for(const d of this.departing){d.age+=dt;d.person.progress+=d.direction*dt*1.3;d.person.stride+=dt*1.3;d.person.x=curbAt(d.stop,d.person.progress);}
    this.departing=this.departing.filter(d=>d.age<6);
    if(this.held&&!atBusStop(p,this.next)){this.resetAfterRecovery();return;}
    const old=this.doorPosition;this.doorPosition=Math.max(0,Math.min(1,old+(this.doors?1:-1)*dt/.8));
    if(!this.doors){
      if(old>0&&this.doorPosition===0&&this.served){this.advance();return;}
      if(!this.held&&this.direction*(p.progress-this.next.progress)>90){this.missed++;this.advance();}
      return;
    }
    if(this.doorPosition<1)return;
    this.dwell+=dt;
    if(!this.transfer){
      const out=this.alight.shift();
      if(out)this.transfer={rider:out,boarding:false,elapsed:0};
      else if(this.queue.length&&this.riders.length<BUS_CAPACITY){this.transfer={rider:this.queue.shift()!,boarding:true,elapsed:0};}
      else if(this.dwell>=6){this.served=true;return;}
    }
    if(this.transfer){const t=this.transfer;t.elapsed+=dt;if(t.elapsed>=TRANSFER_SECONDS){
      if(t.boarding){this.riders.push(t.rider);this.transported++;}
      else {const i=this.riders.indexOf(t.rider);if(i>=0)this.riders.splice(i,1);const s=this.next;this.departing.push({person:{id:t.rider.id,x:s.curbX,progress:s.progress+Math.cos(s.yaw)*3.8,yaw:s.yaw,color:t.rider.color,moving:true,stride:0},age:0,direction:s.direction,stop:s});if(this.departing.length>8)this.departing.shift();}
      this.transfer=undefined;
    }}
  }
  private advance():void {
    if(this.index+1<this.stops.length)this.index++;
    else {this.completed+=Number(this.served);this.direction=this.direction===1?-1:1;this.stops=lineStops(this.first,this.direction);this.index=0;this.tripStart=this.elapsed;this.riders.length=0;}
    this.prepare();
  }
  eta(stop:BusStop,p:BusPose):number|undefined {
    const i=this.stops.findIndex(s=>s.id===stop.id);if(i<this.index)return;
    if(i===this.index&&atBusStop(p,stop))return 0;
    return Math.max(1,Math.ceil((Math.abs(stop.progress-p.progress)/14+(i-this.index)*15)/60));
  }
  /** Pedestrians are confined to the waiting area or the open door approach. */
  people(p:BusPose):Pedestrian[]{
    const s=this.next;
    const point=(r:Rider,i:number):Pedestrian=>{const progress=s.progress+s.direction*(i*1.05-2);return {id:r.id,x:curbAt(s,progress),progress,yaw:s.yaw-Math.PI/2,color:r.color,moving:false,stride:0};};
    const result=[...this.queue.map(point),...this.departing.map(d=>({...d.person}))];
    if(this.transfer){const t=this.transfer;const a=point(t.rider,0),f=Math.min(1,t.elapsed/TRANSFER_SECONDS),k=t.boarding?f:1-f;
      // Front door, right side, approximately 3.8 m ahead of chassis centre.
      const x=p.x+1.35*Math.cos(p.yaw)-3.8*Math.sin(p.yaw), progress=p.progress+1.35*Math.sin(p.yaw)+3.8*Math.cos(p.yaw);
      result.push({...a,x:a.x+(x-a.x)*Math.max(0,2*k-1),progress:a.progress+(progress-a.progress)*Math.min(1,2*k),yaw:Math.atan2(a.x-x,a.progress-progress)+(t.boarding?0:Math.PI),moving:true,boarding:true,y:Math.max(0,p.y-1)*Math.max(0,2*k-1),stride:t.elapsed*1.5});
    }
    return result;
  }
}
