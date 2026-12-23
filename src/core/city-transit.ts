import { city, citiesNear, cityTerminal, cityGridColumns, cityGridRows, CITY_STOP_LINE } from './city.ts';
import { BUS_CAPACITY, type BusPose, type Rider } from './transit.ts';
import type { Pedestrian } from '../traffic/pedestrians.ts';

export interface CityBusStop {
  id:string; name:string; village:string; district:string; progress:number; x:number;
  curbX:number; yaw:number; direction:1|-1; cityId:number; side:-1|1; line:string; distance:number;
}
interface Point { x:number; progress:number; yaw:number; distance:number; turning:boolean }
interface Gate {distance:number; axis:'x'|'progress'; x:number; progress:number}
export interface CityBusRoute { points:Point[]; stops:CityBusStop[]; gates:Gate[]; length:number }
const COLORS=[0x326a91,0xb17442,0x77598e,0x4d8b63,0xa34f58];
const TRANSFER_SECONDS=2.1;
const outerRoutes=new WeakMap<ReturnType<typeof city>,CityBusRoute>();
export const cityLine=(side:-1|1)=>side===1?'301':'302';
export const cityDistrict=(side:-1|1)=>side===1?'Oststadt':'Weststadt';
export const loopDistance=(from:number,to:number,length:number)=>((to-from)%length+length)%length;

/** A clockwise right-hand loop on the existing outer streets. Rounded right
 * turns replace the previous instantaneous terminal lane/yaw changes. */
export function cityBusRoute(id:number,side:-1|1,extended=false):CityBusRoute {
  if(extended){const c=city(id,side),cached=outerRoutes.get(c);if(cached)return cached;const route=suburbanBusRoute(id,side);outerRoutes.set(c,route);return route;}
  const c=city(id,side), left=c.columns[0]+2.35,right=c.columns.at(-1)!-2.35;
  const low=c.rows[0]+2.35,high=c.rows.at(-1)!-2.35,R=7;
  const points:Point[]=[],stops:CityBusStop[]=[],gates:Gate[]=[];
  const add=(x:number,progress:number,yaw:number,turning=false)=>{
    const old=points.at(-1),distance=old?old.distance+Math.hypot(x-old.x,progress-old.progress):0;
    points.push({x,progress,yaw,distance,turning});
  };
  const stop=(x:number,p:number,d:1|-1,name:string)=>{
    const district=cityDistrict(side),index=stops.length;
    add(x,p,d===1?0:Math.PI);
    stops.push({id:`city-bus:${id}:${side}:${index}`,name:`${district} ${name}`,village:district,district,progress:p,x,curbX:x+d*3.1,yaw:d===1?0:Math.PI,direction:d,cityId:id,side,line:cityLine(side),distance:points.at(-1)!.distance});
  };
  const gate=(x:number,p:number,yaw:number,axis:Gate['axis'],cx:number,cp:number)=>{
    add(x,p,yaw);gates.push({distance:points.at(-1)!.distance,axis,x:cx,progress:cp});
  };
  const arc=(cx:number,cp:number,start:number,yaw:number)=>{
    for(let i=1;i<=16;i++){const a=start-i*Math.PI/32;add(cx+R*Math.cos(a),cp+R*Math.sin(a),yaw-i*Math.PI/32,true);}
  };
  // +progress on the left, +X on the top, -progress on the right, -X below.
  const P=c.progress,L=c.columns[0],H=c.columns.at(-1)!,top=c.rows.at(-1)!,bottom=c.rows[0];
  add(left,low+R,0);
  const terminal=cityTerminal(c);
  // Smooth lateral shift into the off-street terminal and back onto the ring.
  const shift=(x0:number,x1:number,p0:number,p1:number)=>{
    const n=Math.ceil((p1-p0)/.4);
    for(let i=1;i<=n;i++){const t=i/n,f=t*t*(3-2*t),dx=(x1-x0)*6*t*(1-t)/(p1-p0);add(x0+(x1-x0)*f,p0+(p1-p0)*t,-Math.atan(dx),i<n);}
  };
  shift(left,terminal.lane,low+R,P-84);
  stop(terminal.lane,P-84,1,'ZOB A');stop(terminal.lane,P-38,1,'ZOB B');
  shift(terminal.lane,left,P-38,P-14);
  gate(left,P-CITY_STOP_LINE-6,0,'progress',L,P);
  stop(left,P+38,1,'Museum');stop(left,P+84,1,'Südpark');
  gate(left,top-CITY_STOP_LINE-6,0,'progress',L,top);add(left,high-R,0);
  arc(left+R,high-R,Math.PI,0); // ends at left+R, high
  for(const x of c.columns.slice(1,-1))gate(x-CITY_STOP_LINE-6,high,-Math.PI/2,'x',x,top);
  gate(H-CITY_STOP_LINE-6,high,-Math.PI/2,'x',H,top);add(right-R,high,-Math.PI/2);
  arc(right-R,high-R,Math.PI/2,-Math.PI/2);
  stop(right,P+84,-1,'Klinikum');stop(right,P+38,-1,'Einkaufszentrum');
  gate(right,P+CITY_STOP_LINE+6,-Math.PI,'progress',H,P);
  stop(right,P-38,-1,'Theater');stop(right,P-84,-1,'Bahnhof');
  gate(right,bottom+CITY_STOP_LINE+6,-Math.PI,'progress',H,bottom);add(right,low+R,-Math.PI);
  arc(right-R,low+R,0,-Math.PI);
  for(const x of c.columns.slice(1,-1).reverse())gate(x+CITY_STOP_LINE+6,low,-3*Math.PI/2,'x',x,bottom);
  gate(L+CITY_STOP_LINE+6,low,-3*Math.PI/2,'x',L,bottom);add(left+R,low,-3*Math.PI/2);
  arc(left+R,low+R,-Math.PI/2,-3*Math.PI/2);
  return {points,stops,gates,length:points.at(-1)!.distance};
}
/** Additional outer ring, using the complete metropolis grid. */
function suburbanBusRoute(id:number,side:-1|1):CityBusRoute{
  const c=city(id,side),cols=cityGridColumns(c),rows=cityGridRows(c),L=cols[0],H=cols.at(-1)!,bottom=rows[0],top=rows.at(-1)!;
  const left=L+2.35,right=H-2.35,low=bottom+2.35,high=top-2.35,R=7,points:Point[]=[],stops:CityBusStop[]=[],gates:Gate[]=[];
  const district=cityDistrict(side),line=side===1?'401':'402';
  const add=(x:number,progress:number,yaw:number,turning=false)=>{
    const old=points.at(-1);points.push({x,progress,yaw,turning,distance:old?old.distance+Math.hypot(x-old.x,progress-old.progress):0});
  };
  const gate=(x:number,p:number,yaw:number,axis:Gate['axis'],cx:number,cp:number)=>{add(x,p,yaw);gates.push({distance:points.at(-1)!.distance,axis,x:cx,progress:cp});};
  const stop=(x:number,p:number,d:1|-1)=>{
    const yaw=d===1?0:Math.PI,index=stops.length;add(x,p,yaw);
    stops.push({id:`suburban-bus:${id}:${side}:${index}`,name:`${district} Quartier ${index+1}`,village:district,district,progress:p,x,curbX:x+d*3.1,yaw,direction:d,cityId:id,side,line,distance:points.at(-1)!.distance});
  };
  const arc=(cx:number,cp:number,start:number,yaw:number)=>{for(let i=1;i<=16;i++){const a=start-i*Math.PI/32;add(cx+R*Math.cos(a),cp+R*Math.sin(a),yaw-i*Math.PI/32,true);}};
  add(left,low+R,0);
  for(let i=0;i<rows.length-1;i++){stop(left,(rows[i]+rows[i+1])/2,1);gate(left,rows[i+1]-CITY_STOP_LINE-6,0,'progress',L,rows[i+1]);}
  add(left,high-R,0);arc(left+R,high-R,Math.PI,0);
  for(const x of cols.slice(1))gate(x-CITY_STOP_LINE-6,high,-Math.PI/2,'x',x,top);
  add(right-R,high,-Math.PI/2);arc(right-R,high-R,Math.PI/2,-Math.PI/2);
  for(let i=rows.length-1;i>0;i--){stop(right,(rows[i]+rows[i-1])/2,-1);gate(right,rows[i-1]+CITY_STOP_LINE+6,-Math.PI,'progress',H,rows[i-1]);}
  add(right,low+R,-Math.PI);arc(right-R,low+R,0,-Math.PI);
  for(const x of cols.slice(0,-1).reverse())gate(x+CITY_STOP_LINE+6,low,-3*Math.PI/2,'x',x,bottom);
  add(left+R,low,-3*Math.PI/2);arc(left+R,low+R,-Math.PI/2,-3*Math.PI/2);
  return {points,stops,gates,length:points.at(-1)!.distance};
}
export function cityBusPoseAt(route:CityBusRoute,distance:number):Point {
  const d=loopDistance(0,distance,route.length),points=route.points;
  let lo=0,hi=points.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].distance<=d)lo=mid;else hi=mid;}
  const a=points[lo],b=points[hi],t=(d-a.distance)/(b.distance-a.distance||1);
  const delta=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
  return {x:a.x+(b.x-a.x)*t,progress:a.progress+(b.progress-a.progress)*t,yaw:a.yaw+delta*t,distance:d,turning:b.turning};
}
export function cityBusProjection(route:CityBusRoute,x:number,p:number):{distance:number;error:number} {
  let best={distance:0,error:Infinity};
  for(let i=1;i<route.points.length;i++){
    const a=route.points[i-1],b=route.points[i],dx=b.x-a.x,dp=b.progress-a.progress;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(p-a.progress)*dp)/(dx*dx+dp*dp||1)));
    const error=Math.hypot(x-a.x-t*dx,p-a.progress-t*dp);
    if(error<best.error)best={distance:a.distance+t*(b.distance-a.distance),error};
  }
  return best;
}
export function cityBusStopsNear(from:number,to:number):CityBusStop[] {
  return citiesNear(from,to).flatMap(c=>cityBusRoute(c.id,c.side).stops).filter(s=>s.progress>=from&&s.progress<to);
}
export function suburbanBusStopsNear(from:number,to:number):CityBusStop[]{return citiesNear(from,to).flatMap(c=>cityBusRoute(c.id,c.side,true).stops).filter(s=>s.progress>=from&&s.progress<to);}
export function atCityBusStop(p:BusPose,s:CityBusStop):boolean {
  return Math.abs(p.progress-s.progress)<=3&&Math.abs(p.x-s.x)<=.8&&p.y>1&&p.y<2.8&&Math.cos(p.yaw-s.yaw)>.985&&p.speed<=.3;
}
interface Transfer {rider:Rider; boarding:boolean; elapsed:number}
/** Fixed-step passenger exchange for both the player and AI city buses. */
export class CityBusService {
  readonly route:CityBusRoute; readonly stops:CityBusStop[]; readonly line:string; readonly capacity:number;
  readonly side:-1|1; readonly cityId:number; private readonly prefix:string; private readonly startIndex:number;
  index=0; elapsed=0; tripStart=0; doors=false; doorPosition=0;
  served=false; completed=0; transported=0; alighted=0; missed=0; onTime=0; delay=0;
  readonly riders:Rider[]=[];
  private queue:Rider[]=[]; private transfer?:Transfer; private alight:Rider[]=[];
  private dwell=0; private serial=0; private sequence=0; private due=0;
  private departing:{person:Pedestrian;age:number;direction:1|-1}[]=[];
  get next(){return this.stops[this.index];}
  get direction(){return this.next.direction;}
  get target(){return `${cityDistrict(this.side)} Ring`;}
  get held(){return this.doors||this.doorPosition>0;}
  get busy(){return this.doors&&(!this.served||!!this.transfer);}
  get scheduled(){return this.due;}
  get waiting(){return this.queue.length+Number(!!this.transfer?.boarding);}
  constructor(id:number,side:-1|1,line=cityLine(side),prefix='city-player',startIndex=0,capacity=BUS_CAPACITY,extended=false){
    this.capacity=capacity;this.cityId=id;this.side=side;this.line=line;this.prefix=prefix;this.route=cityBusRoute(id,side,extended);this.stops=this.route.stops;
    this.startIndex=this.index=startIndex;this.prepare();
  }
  resumeProgress(s:{index:number;elapsed:number;completed:number;transported:number;onTime:number;missed:number;delay:number;tripStart:number;scheduled:number;sequence:number;riders:Rider[]}){
    this.index=Math.min(s.index,this.stops.length-1);this.elapsed=s.elapsed;this.tripStart=s.tripStart;this.due=s.scheduled;this.sequence=s.sequence;
    this.completed=s.completed;this.transported=s.transported;this.onTime=s.onTime;this.missed=s.missed;this.delay=s.delay;
    this.riders.splice(0,this.riders.length,...s.riders.slice(0,this.capacity));this.serial=this.transported+100;this.prepare();
  }
  saveProgress(){return {index:this.index,elapsed:this.elapsed,completed:this.completed,transported:this.transported,onTime:this.onTime,missed:this.missed,delay:this.delay,direction:this.direction,tripStart:this.tripStart,scheduled:this.scheduled,sequence:this.sequence,riders:this.riders.map(r=>({...r})),region:this.cityId};}
  private prepare(){
    this.served=false;this.dwell=0;this.queue=[];
    const n=2+((this.cityId+this.index+(this.side===1?1:2))%3+3)%3;
    for(let i=0;i<n;i++)this.queue.push({id:`${this.prefix}-${this.serial++}`,destination:this.sequence+1+i%3,color:COLORS[(i+this.index)%COLORS.length]});
  }
  toggle(p:BusPose):string {
    if(this.doors){if(this.busy)return 'Passenger exchange in progress';this.doors=false;return 'Doors closing';}
    if(this.doorPosition>0)return 'Doors closing';
    if(!atCityBusStop(p,this.next))return 'Stop at the marked city bus stop, aligned with the kerb';
    this.doors=true;this.dwell=0;this.delay=this.elapsed-this.scheduled;if(Math.abs(this.delay)<=45)this.onTime++;
    this.alight=this.riders.filter(r=>r.destination<=this.sequence);return 'Doors opening';
  }
  private cancelDoors(){this.doors=false;this.doorPosition=0;if(this.transfer?.boarding)this.queue.unshift(this.transfer.rider);this.transfer=undefined;this.alight=[];if(this.served)this.advance();}
  resetAfterRecovery(){this.cancelDoors();this.index=this.startIndex;this.sequence=0;this.riders.length=0;this.departing=[];this.due=this.elapsed;this.prepare();}
  step(dt:number,p:BusPose){
    if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);this.elapsed+=dt;
    for(const d of this.departing){d.age+=dt;d.person.progress+=d.direction*dt*1.25;d.person.stride+=dt*1.25;}
    this.departing=this.departing.filter(d=>d.age<6);
    if(this.held&&!atCityBusStop(p,this.next)){this.cancelDoors();return;}
    const old=this.doorPosition;this.doorPosition=Math.max(0,Math.min(1,old+(this.doors?1:-1)*dt/.8));
    if(!this.doors){if(old>0&&this.doorPosition===0&&this.served)this.advance();return;}
    if(this.doorPosition<1)return;this.dwell+=dt;
    if(!this.transfer){const out=this.alight.shift();if(out)this.transfer={rider:out,boarding:false,elapsed:0};
      else if(this.queue.length&&this.riders.length<this.capacity)this.transfer={rider:this.queue.shift()!,boarding:true,elapsed:0};
      else if(this.dwell>=4.2){this.served=true;return;}}
    const t=this.transfer;if(!t)return;t.elapsed+=dt;if(t.elapsed<TRANSFER_SECONDS)return;
    if(t.boarding){this.riders.push(t.rider);this.transported++;}
    else {const i=this.riders.indexOf(t.rider);if(i>=0)this.riders.splice(i,1);this.alighted++;
      const s=this.next;this.departing.push({person:{id:t.rider.id,x:s.curbX,progress:s.progress+s.direction*3.8,yaw:s.yaw,color:t.rider.color,moving:true,stride:0},age:0,direction:s.direction});}
    this.transfer=undefined;
  }
  private advance(){const previous=this.next;this.sequence++;this.index=(this.index+1)%this.stops.length;if(this.sequence%this.stops.length===0)this.completed++;
    this.due+=15+loopDistance(previous.distance,this.next.distance,this.route.length)/7;this.prepare();}
  eta(stop:CityBusStop,p:BusPose):number|undefined {
    if(stop.cityId!==this.cityId||stop.side!==this.side)return;
    const idx=this.stops.findIndex(s=>s.id===stop.id);if(idx<0)return;
    if(idx===this.index&&atCityBusStop(p,stop))return 0;
    const projected=cityBusProjection(this.route,p.x,p.progress);if(projected.error>25)return;
    const hops=(idx-this.index+this.stops.length)%this.stops.length;
    return Math.max(1,Math.ceil((loopDistance(projected.distance,stop.distance,this.route.length)/7+hops*15)/60));
  }
  people(p:BusPose):Pedestrian[]{
    const s=this.next,point=(r:Rider,i:number):Pedestrian=>({id:r.id,x:s.curbX,progress:s.progress+s.direction*(i*1.05-1.5),yaw:s.yaw-Math.PI/2,color:r.color,moving:false,stride:0});
    const result=[...this.queue.map(point),...this.departing.map(d=>({...d.person}))];
    if(this.transfer){const t=this.transfer,a=point(t.rider,0),f=Math.min(1,t.elapsed/TRANSFER_SECONDS),k=t.boarding?f:1-f;
      const x=p.x+1.35*Math.cos(p.yaw)-3.8*Math.sin(p.yaw),progress=p.progress+1.35*Math.sin(p.yaw)+3.8*Math.cos(p.yaw);
      result.push({...a,x:a.x+(x-a.x)*Math.max(0,2*k-1),progress:a.progress+(progress-a.progress)*Math.min(1,2*k),yaw:Math.atan2(a.x-x,a.progress-progress)+(t.boarding?0:Math.PI),moving:true,boarding:true,y:Math.max(0,p.y-1)*Math.max(0,2*k-1),stride:t.elapsed*1.5});}
    return result;
  }
}
