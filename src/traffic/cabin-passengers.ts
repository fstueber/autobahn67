import {humanSeed} from '../core/human-profile.ts';
import {CITY_TRAIN_LENGTH,type CityTrainPose} from '../core/city-station.ts';
import type {RailLine,RailPose} from '../core/rail-operator.ts';
import type {TravelRoute,TravelPose} from '../core/travel-network.ts';
import type {Rider} from '../core/transit.ts';
import type {Pedestrian} from './pedestrians.ts';

export interface SeatPosition {x:number;y:number;z:number;yaw:number;seatHeight:number;standing?:boolean}
export interface CabinTransform {x:number;progress:number;y:number;yaw:number;pitch?:number;roll?:number}
const COLORS=[0x4c6376,0x966b51,0x5e756b,0x705a76,0x939082,0x4b5463,0x8e5148];
const seat=(x:number,y:number,z:number,yaw=0,seatHeight=.44):SeatPosition=>({x,y,z,yaw,seatHeight});
/** Layout matches actual seat geometry in BusModels. Local -Z is forward. */
export function busSeats(doubleDecker=false,rear=false):SeatPosition[]{
  const seats:SeatPosition[]=[];
  if(rear){for(const side of [-1,1])for(let z=-2.2;z<2.6;z+=1.1)seats.push(seat(side*.8,-1,z,0,.37));return seats;}
  const floor=doubleDecker?-1*.85-.79:-1,height=doubleDecker?.37*.85:.37;
  for(const side of [-1,1])for(let z=-1.9;z<5.3;z+=1.15)seats.push(seat(side*.8,floor,z,0,height));
  if(doubleDecker)for(const side of [-1,1])for(let z=-4.5;z<5.4;z+=1.1)seats.push(seat(side*.8,.43,z,0,.36));
  return seats;
}
export function localOccupant(id:string,color:number,slot:SeatPosition,pose:CabinTransform,seated=true,moving=false,stride=0):Pedestrian{
  const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw),pitch=pose.pitch??0,roll=pose.roll??0;
  // Three's YXZ order: roll around Z, pitch around X, then turn around Y.
  const x0=slot.x*Math.cos(roll)-slot.y*Math.sin(roll),y0=slot.x*Math.sin(roll)+slot.y*Math.cos(roll);
  const y1=y0*Math.cos(pitch)-slot.z*Math.sin(pitch),z1=y0*Math.sin(pitch)+slot.z*Math.cos(pitch);
  return {id,color,x:pose.x+x0*c+z1*s,y:pose.y+y1,progress:pose.progress+x0*s-z1*c,
    yaw:pose.yaw+slot.yaw,pitch,roll,seated:seated&&!slot.standing,seatHeight:slot.seatHeight,
    attached:true,sheltered:true,moving,stride};
}
interface Assigned {slot:number;entered:number}
interface CabinState {seats:Map<string,Assigned>;lastSeen:number;length:number}
export class BusCabinCrowd {
  private states=new Map<string,CabinState>();
  /** Stable seat allocation across alighting, not based on changing array index.
   * New passengers traverse the aisle and sit, while the actual ticket/door
   * simulation remains authoritative. */
  occupants(id:string,riders:readonly Rider[],pose:CabinTransform,time:number,doorsOpen:boolean,layout:readonly SeatPosition[],exchanging:ReadonlySet<string>=new Set(),allowStanding=true){
    let state=this.states.get(id);const fresh=!state||time<state.lastSeen||time-state.lastSeen>20||state.length!==layout.length;
    if(fresh){state={seats:new Map(),lastSeen:time,length:layout.length};this.states.set(id,state);}
    const s=state!,riderIds=new Set(riders.map(r=>r.id));
    for(const rider of s.seats.keys())if(!riderIds.has(rider))s.seats.delete(rider);
    const used=new Set([...s.seats.values()].map(a=>a.slot)),result:Pedestrian[]=[];
    const layoutWithStanding=[...layout];
    if(allowStanding)for(let z=-2.4;z<=4.2;z+=.82)layoutWithStanding.push({...seat(0,layout[0]?.y??-1,z,Math.PI/2),standing:true});
    for(const r of riders){
      let a=s.seats.get(r.id);
      if(!a){let index=0;while(used.has(index))index++;if(index>=layoutWithStanding.length)continue;
        a={slot:index,entered:!fresh&&doorsOpen?time:-Infinity};s.seats.set(r.id,a);used.add(index);}
      if(exchanging.has(r.id))continue;
      const slot=layoutWithStanding[a.slot];if(!slot)continue;
      // Stair access to an upper deck is not animated through a solid ceiling.
      const duration=slot.y>0?0:Math.min(5.5,Math.abs(slot.z+3.8)/1.4+1.15),elapsed=time-a.entered;
      if(elapsed<duration){
        const walk=Math.max(0,Math.min(1,elapsed/Math.max(.1,duration-.8)));
        const cross=Math.max(0,Math.min(1,(elapsed-duration+.8)/.8));
        const loc={...slot,x:slot.x*cross,z:-3.8+(slot.z+3.8)*walk,yaw:cross>.01?slot.yaw:Math.PI};
        result.push(localOccupant(r.id,r.color,loc,pose,false,true,Math.abs(slot.z+3.8)*walk+Math.abs(slot.x)*cross));
      }else result.push(localOccupant(r.id,r.color,slot,pose,true,false));
    }
    s.lastSeen=time;
    if(this.states.size>48)for(const [key,value] of this.states)if(time-value.lastSeen>20||this.states.size>64&&key!==id)this.states.delete(key);
    return result;
  }
}
function sampledSeats(id:string,layout:readonly SeatPosition[],pose:CabinTransform,eye:{x:number;progress:number;y:number},occupied=.57){
  const out:Pedestrian[]=[];
  for(const [i,slot] of layout.entries()){
    const key=id+':seat:'+i,seed=humanSeed(key);
    if(seed%100>=occupied*100)continue;
    const p=localOccupant(key,COLORS[seed%COLORS.length],slot,pose);
    if(Math.hypot(p.x-eye.x,p.progress-eye.progress,(p.y??0)-eye.y)<65)out.push(p);
  }
  return out;
}
/** Occupants are deterministic ambient passengers, not extra gameplay tickets.
 * Coordinates are the same as the rendered carriage seats. */
export function trainCabinPeople(train:CityTrainPose,eye:{x:number;progress:number;y:number}){
  const layout:SeatPosition[]=[];
  for(let i=0;i<5;i++)for(const d of [-3.6,-1.2,1.2,3.6])for(const side of [-1,1])
    layout.push(seat(side*1.57*.66,-1.01,((i-2)*15.8+d)*train.length/CITY_TRAIN_LENGTH,0,.57));
  return sampledSeats(train.id,layout,train,eye);
}
export function urbanCabinPeople(line:RailLine,pose:RailPose,eye:{x:number;progress:number;y:number}){
  const layout:SeatPosition[]=[],n=line.kind==='tram'?2:3;
  for(let i=0;i<n;i++)for(const d of [-3.15,-1.05,1.05,3.15])for(const side of [-1,1])
    layout.push(seat(side*.88,-.97,(i-(n-1)/2)*16+d,side*Math.PI/2,.555));
  return sampledSeats(line.id,layout,pose,eye);
}
export function travelCabinPeople(route:TravelRoute,pose:TravelPose,eye:{x:number;progress:number;y:number}){
  // The taxi does not have modeled passenger seats. Its cabin stays clear.
  if(route.kind==='taxi')return [];
  const low=route.kind==='ferry'?1.1:route.kind==='airplane'?.85:.22,layout:SeatPosition[]=[],doors=[-route.length*.28,route.length*.25];
  for(const side of [-1,1])for(let z=-route.length/2+.5;z<route.length/2-.2;z+=2){
    if(doors.some(a=>Math.abs(a-z)<1.1))continue;
    layout.push(seat(side*(route.width/2-.52),low+.01,z,0,.50));
  }
  return sampledSeats(route.id,layout,pose,eye,route.kind==='airplane'?.73:.51);
}
