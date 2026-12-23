import {StationInterlocking,type PlatformTrack} from './rail-interlocking.ts';
import {city,cityBounds,cityGridColumns,cityGridRows,cityRegionName,type City} from './city.ts';
import {cityStation} from './city-station.ts';
import {urbanRailLine,urbanFloor} from './urban-rail.ts';
import {newCabin,moveCabin,type Cabin} from './cabin.ts';
import type {StationWalkPose} from './station-walking.ts';
import type {RuralBox} from './rural-road.ts';

export type TravelKind='street-tram'|'regional-rail'|'metro-cross'|'taxi'|'coach'|'airplane'|'ferry';
export interface TravelPoint {x:number;progress:number;y:number}
export interface TravelStop extends TravelPoint {name:string;access:TravelPoint;transfer?:TravelPoint}
export interface TravelRoute {platform?:PlatformTrack;bypass?:TravelPoint[];through?:boolean;request?:TaxiRun;id:string;region:number;kind:TravelKind;name:string;length:number;width:number;speed:number;dwell:number;phase:number;stops:TravelStop[];legs:TravelPoint[][]}
export type FlightPhase='gate'|'pushback'|'taxi'|'takeoff'|'climb'|'cruise'|'approach'|'landing';
export interface TravelPose extends TravelPoint {flightPhase?:FlightPhase;pitch?:number;yaw:number;direction:1|-1;doors:number;stop?:number;next:number;seconds:number;speed:number}
export interface TravelRide {route:TravelRoute;cabin:Cabin;lastYaw?:number}
export const REGION_LENGTH=4800;
const START=city(0,1).progress;
export const travelRegion=(p:number)=>Math.round((p-START)/REGION_LENGTH);
export const regionName=(id:number,side:-1|1=1)=>cityRegionName(id,side);
const point=(x:number,progress:number,y=0):TravelPoint=>({x,progress,y});
const stop=(name:string,x:number,p:number,y:number,ax:number,ap:number,ay=0,transfer?:TravelPoint):TravelStop=>({name,x,progress:p,y,access:point(ax,ap,ay),transfer});
const cache=new Map<number,TravelRoute[]>();
const railWidth=2.8;
export interface TaxiRun {requested:number;arrival:number;depart?:number;approach:TravelPoint[];pickup:TravelStop;destination:TravelStop;}
function route(region:number,kind:TravelKind,suffix:string,name:string,length:number,width:number,speed:number,dwell:number,stops:TravelStop[],via:TravelPoint[][]=[],phase=0):TravelRoute{
 return {id:`${kind}:${region}:${suffix}`,region,kind,name,length,width,speed,dwell,phase,stops,legs:stops.slice(0,-1).map((s,i)=>[s,...(via[i]??[]),stops[i+1]])};
}
export function airportLocation(id:number){
 const c=city(id,1),b=cityBounds(c);
 return {x:Math.min(2460,b.right+155),progress:c.progress+220};
}
export function portLocation(id:number){
 const c=city(id,-1),b=cityBounds(c);
 return {x:Math.max(-2460,b.left-110),progress:c.progress+120};
}
export function regionalStop(id:number,side:-1|1=1):TravelStop{
 const c=city(id,side),b=cityBounds(c),x=side===1?b.right+28:b.left-28;
 return stop(regionName(id,side)+' Regionalbahnhof',x,c.progress+1,0,x-side*3.1,c.progress+1);
}
/** Each city has independent timetable-driven services; neighbouring region
 * routes connect at identical station/terminal coordinates. */
export function travelRoutes(id:number):TravelRoute[]{
 const saved=cache.get(id);if(saved)return saved;
 const result:TravelRoute[]=[];
 for(const side of [-1,1] as const){
  const c=city(id,side),grid=cityGridColumns(c),b=cityBounds(c),name=regionName(id,side),p=c.progress+240;
  const inner=side===1?grid[0]:grid.at(-1)!;
  // Dedicated curb-running road tram, with street-level stops and crossing rails.
  const stops=[1,4,7,10,12].map((n,i)=>{
   const j=side===1?n:12-n,x=(grid[j]+grid[j+1])/2;
   return stop(name+' '+['Altstadt','Marktplatz','Klinikum','Wohnviertel','Regionalbahn'][i],x,p+2.35,.04,x,p+6.6);
  });
  result.push(route(id,'street-tram',String(side),`S${side===1?3:4} · ${name}`,30,2.7,10,18,stops,[],side===1?3:9));
  // Second metro axis runs below the first; transfer access is provided at
  // its crossing, so passengers may transfer without emerging onto the street.
  const cross=urbanRailLine(c,'metro'),cx=cross.stops[2].x;
  const metroStops=[-600,-360,46,360,600].map((n,i)=>stop(name+' '+['Süd','Park','Kreuz U-Bahn','Nord','Messe'][i],cx,c.progress+n,-13,cx+3.1,c.progress+n,0,i===2?point(cx+3.1,cross.progress+4.5,urbanFloor(cross)):undefined));
  result.push(route(id,'metro-cross',String(side),`U${side===1?3:4} · ${name}`,44,2.8,18,20,metroStops,[],side===1?5:12));
  const a=regionalStop(id,side),d=regionalStop(id+1,side);
  if(id%2!==0){for(const v of [a,d]){v.x+=side*8;v.access.x+=side*8;}}
  // A platform loop branches off the through running line. Its smooth taper
  // is shared by the timetable, manual driver and visible pointwork.
  const base=(a.x+d.x)/2,mp=(a.progress+d.progress)/2,shift=side*5.2;
  const mid=stop(`Nordfeld ${id} · Landbahnhof`,base+shift,mp,0,base+shift+side*3.1,mp);
  const original=(p:number)=>a.x+(d.x-a.x)*(p-a.progress)/(d.progress-a.progress);
  const branch=(p:number)=>{const u=Math.max(0,Math.min(1,(230-Math.abs(p-mp))/150));return point(original(p)+shift*u*u*(3-2*u),p);};
  const approach=[point(original(mp-230),mp-230),...Array.from({length:10},(_,i)=>branch(mp-215+i*15)),branch(mp-65)];
  const departure=[branch(mp+65),...Array.from({length:10},(_,i)=>branch(mp+80+i*15)),point(original(mp+230),mp+230)];
  const train=route(id,'regional-rail',String(side),`RE ${side===1?'10':'11'} · ${regionName(id,side)} – ${regionName(id+1,side)}`,76,railWidth,32,28,[a,mid,d],[approach,departure],side===1?8:16);
  train.bypass=[point(original(mp-230),mp-230),point(original(mp+230),mp+230)];train.platform=1;result.push(train);
  // Taxi/shuttle follows the regular orthogonal street grid, to an outer
  // terminal served by its own paved pickup lane.
  const s=cityStation(c),hubX=side===1?c.columns.at(-1)!:c.columns[0],outer=side===1?grid.at(-1)!:grid[0];
  const aTaxi=stop(name+' Hbf Taxistand',hubX+2.35,c.progress-38,0,hubX+5.9,c.progress-38);
  const midX=side===1?grid[7]:grid[6],midTaxi=stop(name+' Zentrum',midX+2.35,c.progress+175,0,midX+5.9,c.progress+175);
  const airport=airportLocation(id),port=portLocation(id),end=side===1?airport:port;
  const zTaxi=stop(side===1?'Flughafen Terminal':'Westhafen Terminal',end.x- side*24,end.progress,0,end.x-side*24,end.progress+3.1);
  result.push(route(id,'taxi',String(side),`Taxi · ${name}`,5,1.9,12,22,[aTaxi,midTaxi,zTaxi],[
   [point(hubX+2.35,c.progress+2.35),point(midX+2.35,c.progress+2.35)],
   [point(midX+2.35,c.progress+240),point(outer,c.progress+240),point(outer,end.progress),point(zTaxi.x,end.progress)]
  ],2));
 }
 const aa=airportLocation(id),ab=airportLocation(id+1);
 if(id%2!==0){aa.progress+=34;ab.progress+=34;}
 const airA=stop(regionName(id)+' Airport · Gate A',aa.x,aa.progress,0,aa.x-5.5,aa.progress+2),
 airB=stop(regionName(id+1)+' Airport · Gate A',ab.x,ab.progress,0,ab.x-5.5,ab.progress+2);
 result.push(route(id,'airplane','A','TW 101 · Regionalflug',35,4.4,65,35,[airA,airB],[
  [point(aa.x+46,aa.progress+260),point(aa.x+46,aa.progress+600,0),point(aa.x+46,aa.progress+1000,150),
   point(ab.x+46,ab.progress-1000,150),point(ab.x+46,ab.progress-600,0),point(ab.x+46,ab.progress-260,0)]
 ],4));
 const port=portLocation(id),pa=stop(regionName(id,-1)+' Hafen Süd',port.x-24,port.progress-420,0,port.x-15,port.progress-420),
 pb=stop(regionName(id,-1)+' Hafen Nord',port.x-24,port.progress+420,0,port.x-15,port.progress+420);
 result.push(route(id,'ferry','F','F1 · Hafenfähre',30,7,8,24,[pa,pb],[[point(port.x-88,port.progress-320),point(port.x-88,port.progress+320)]],7));
 // Regional coach operates between the same cities via an independent outer road.
 const ca=regionalStop(id),cb=regionalStop(id+1),x1=ca.x+10,x2=cb.x+10;
 result.push(route(id,'coach','C','X50 · Regionalexpress',13,2.6,22,25,[
  stop(regionName(id)+' Fernbusbahnhof',x1,ca.progress+40,0,x1+3.1,ca.progress+40),
  stop(regionName(id+1)+' Fernbusbahnhof',x2,cb.progress+40,0,x2+3.1,cb.progress+40)
 ],[],11));
 cache.set(id,result);if(cache.size>12)cache.delete(cache.keys().next().value!);return result;
}
const secondaryFlights=new Map<number,TravelRoute[]>();
/** Gate B uses its own apron and parallel runway. Keep the original route
 * catalogue stable; local discovery additionally includes these flights. */
export function airportGateRoutes(id:number):TravelRoute[]{
 const cached=secondaryFlights.get(id);if(cached)return cached;
 const a=airportLocation(id),b=airportLocation(id+1),parity=id%2===0?0:34;
 const aa=stop(regionName(id)+' Airport · Gate B',a.x-8,a.progress+86+parity,0,a.x-14,a.progress+88+parity),
 bb=stop(regionName(id+1)+' Airport · Gate B',b.x-8,b.progress+86+parity,0,b.x-14,b.progress+88+parity);
 const result=[route(id,'airplane','B','TW 203 · CityJet',42,4.9,75,42,[aa,bb],[[
  point(a.x+84,aa.progress+190),point(a.x+84,a.progress+620),point(a.x+84,a.progress+1080,180),
  point(b.x+84,b.progress-1080,180),point(b.x+84,b.progress-620),point(b.x+84,bb.progress-190)
 ]],68)];
 secondaryFlights.set(id,result);if(secondaryFlights.size>12)secondaryFlights.delete(secondaryFlights.keys().next().value!);return result;
}
export function travelRoutesNear(p:number):TravelRoute[]{
 const id=travelRegion(p);return [id-1,id,id+1].flatMap(n=>[...travelRoutes(n),...airportGateRoutes(n)]);
}
const dist=(a:TravelPoint,b:TravelPoint)=>Math.hypot(a.x-b.x,a.progress-b.progress,a.y-b.y);
function legLength(leg:TravelPoint[]){return leg.slice(1).reduce((sum,p,i)=>sum+dist(leg[i],p),0);}
function yaw(a:TravelPoint,b:TravelPoint){return -Math.atan2(b.x-a.x,b.progress-a.progress);}
function legPose(leg:TravelPoint[],fraction:number):TravelPoint&{yaw:number}{
 let d=legLength(leg)*Math.max(0,Math.min(1,fraction));
 for(let i=1;i<leg.length;i++){const a=leg[i-1],b=leg[i],l=dist(a,b);if(d<=l||i===leg.length-1){const f=Math.max(0,Math.min(1,l?d/l:0));return {x:a.x+(b.x-a.x)*f,progress:a.progress+(b.progress-a.progress)*f,y:a.y+(b.y-a.y)*f,yaw:yaw(a,b)};}d-=l;}
 return {...leg[0],yaw:0};
}
/** Survey both platform routes on the same pair of shared approach tracks.
 * The alternate platform is farther out; neither route enters the independent
 * express through track. The original route identity is retained at handoff. */
export function regionalPlatformRoute(base:TravelRoute,platform:PlatformTrack):TravelRoute{
 if(!base.bypass||base.stops.length!==3)return base;
 const [a,m,b]=base.stops,mp=m.progress,mx=(a.x+b.x)/2,side=Math.sign(m.x-mx)||1;
 const original=(p:number)=>a.x+(b.x-a.x)*(p-a.progress)/(b.progress-a.progress);
 const shift=side*(platform===1?5.2:12.4);
 const branch=(p:number)=>{const u=Math.max(0,Math.min(1,(230-Math.abs(p-mp))/150));return point(original(p)+shift*u*u*(3-2*u),p);};
 const mid={...m,name:m.name.replace(/ · Gleis [12]$/,'')+(platform===2?' · Gleis 2':''),x:mx+shift,access:point(mx+shift+side*3.1,mp)};
 const approach=[point(original(mp-230),mp-230),...Array.from({length:10},(_,i)=>branch(mp-215+i*15)),branch(mp-65)];
 const departure=[branch(mp+65),...Array.from({length:10},(_,i)=>branch(mp+80+i*15)),point(original(mp+230),mp+230)];
 return {...base,platform,stops:[a,mid,b],legs:[[a,...approach,mid],[mid,...departure,b]]};
}
/** Independent express track connects to the through line inside the passing
 * loop. The platform line never overlaps it, even at the outer approaches. */
const expressCache=new WeakMap<TravelRoute,{phase:number;route:TravelRoute}>();
export function passingExpress(local:TravelRoute):TravelRoute|undefined{
 if(!local.bypass)return;
 const existing=expressCache.get(local);if(existing?.phase===local.phase)return existing.route;
 const [a,m,b]=local.stops,side=Math.sign(m.x-(a.x+b.x)/2)||1;
 const base=(p:number)=>a.x+(b.x-a.x)*(p-a.progress)/(b.progress-a.progress);
 const x=(p:number)=>base(p)-side*5.2*Math.min(1,Math.max(0,(Math.abs(p-m.progress)-65)/165));
 const stops=[a,b].map(s=>({...s,x:x(s.progress),access:{...s.access,x:x(s.progress)-side*3.1}}));
 const path=[stops[0],...[-230,-65,65,230].map(n=>point(x(m.progress+n),m.progress+n)),stops[1]];
 const duration=local.legs.map(l=>Math.max(9,legLength(l)/local.speed*1.52));
 // The express is on a separate line; both services can operate even when
 // the player takes over the local train. In automatic mode they meet near the loop.
 const half=duration[0]+duration[1]+2*local.dwell;
 const speed=legLength(path)*1.52/Math.max(9,half-local.dwell);
 const route={...local,id:local.id+':express',name:'IC · Durchfahrt',length:96,speed,width:2.8,stops,legs:[path],phase:local.phase+half,bypass:undefined,through:true};expressCache.set(local,{phase:local.phase,route});return route;
}
export function passingBlock(local:TravelRoute,time:number,driver?:TravelDriver){
 const express=passingExpress(local);if(!express)return;
 const p=travelPose(express,time),l=driver?.route.id===local.id?driver.pose:travelPose(local,time);
 const center=local.stops[1].progress,within=Math.abs(p.progress-center)<=230+express.length/2;
 return {throughOccupied:within,platformOccupied:Math.abs(l.progress-center)<=230+local.length/2,
  switchLocked:within||Math.abs(l.progress-center)<=230+local.length/2,
  throughSignal:within?'STOP' as const:Math.abs(p.progress-center)<450?'CAUTION' as const:'CLEAR' as const};
}
interface FlightSegment{a:TravelPoint;b:TravelPoint;length:number;v0:number;v1:number;duration:number;phase:FlightPhase;yaw:number;pitch:number}
const flightSchedules=new WeakMap<TravelRoute,{out:FlightSegment[];back:FlightSegment[];duration:number}>();
function flightSegments(r:TravelRoute,path:TravelPoint[]):FlightSegment[]{
 const n=path.length,speeds=path.map((_,i)=>i===0||i===n-1?0:i===1||i===n-2?12:i===2||i===n-3?Math.min(r.speed,43):r.speed);
 return path.slice(1).map((b,i)=>{
  const a=path[i],length=dist(a,b),v0=speeds[i],v1=speeds[i+1];
  const phase:FlightPhase=i===0?'taxi':i===1?'takeoff':b.y>a.y?'climb':a.y>b.y?'approach':a.y>5?'cruise':i===n-3?'landing':'taxi';
  return {a,b,length,v0,v1,duration:Math.max(.1,2*length/Math.max(1,v0+v1)),phase,yaw:yaw(a,b),pitch:Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.progress-a.progress))};
 });
}
export function aircraftPose(r:TravelRoute,time:number):TravelPose{
 let schedule=flightSchedules.get(r);
 if(!schedule){const out=flightSegments(r,r.legs[0]),back=flightSegments(r,[...r.legs[0]].reverse()),duration=2*r.dwell+[...out,...back].reduce((a,p)=>a+p.duration,0);schedule={out,back,duration};flightSchedules.set(r,schedule);}
 let t=((time+r.phase)%schedule.duration+schedule.duration)%schedule.duration;
 for(const direction of [1,-1] as const){
  const segments=direction===1?schedule.out:schedule.back,i=direction===1?0:1,next=1-i;
  if(t<r.dwell)return {...r.stops[i],yaw:segments[0].yaw,direction,doors:Math.max(0,Math.min(1,(t-.4)/1.1,(r.dwell-t-.4)/1.1)),stop:i,next,seconds:r.dwell-t,speed:0,flightPhase:'gate',pitch:0};
  t-=r.dwell;
  const total=segments.reduce((a,b)=>a+b.duration,0);
  let passed=0;
  for(let k=0;k<segments.length;k++){
   const p=segments[k];if(t<p.duration){
    const u=t/p.duration,speed=p.v0+(p.v1-p.v0)*u,f=(p.v0*u+.5*(p.v1-p.v0)*u*u)/Math.max(.001,(p.v0+p.v1)/2);
    // Interpolate view heading into the next taxi segment, retaining the actual surveyed line.
    const prev=segments[k-1],nextPart=segments[k+1],blend=(a:number,b:number,q:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*q;
    let heading=p.yaw,pitch=p.pitch;
    if(prev&&u<.12){heading=blend(prev.yaw,p.yaw,.5+u/.24);pitch=prev.pitch+(p.pitch-prev.pitch)*(.5+u/.24);}
    else if(nextPart&&u>.88){heading=blend(p.yaw,nextPart.yaw,(u-.88)/.24);pitch=p.pitch+(nextPart.pitch-p.pitch)*(u-.88)/.24;}
    return {x:p.a.x+(p.b.x-p.a.x)*f,progress:p.a.progress+(p.b.progress-p.a.progress)*f,y:p.a.y+(p.b.y-p.a.y)*f,yaw:heading,pitch,direction,doors:0,next,seconds:total-passed-t,speed,flightPhase:k===0&&t<8?'pushback':p.phase};
   }t-=p.duration;passed+=p.duration;
  }
 }
 return {...r.stops[0],yaw:0,direction:1,doors:0,next:0,seconds:0,speed:0,flightPhase:'gate',pitch:0};
}
export function travelPose(r:TravelRoute,time:number):TravelPose{
 if(r.request)return taxiPose(r,time);if(r.kind==='airplane')return aircraftPose(r,time);
 const n=r.stops.length,order=[...Array.from({length:n},(_,i)=>i),...Array.from({length:n-2},(_,i)=>n-2-i)];
 const leg=(i:number,j:number)=>i<j?r.legs[i]:[...r.legs[j]].reverse();
 const duration=(i:number,j:number)=>Math.max(9,legLength(leg(i,j))/r.speed*1.52);
 const cycle=order.reduce((a,i,k)=>a+r.dwell+duration(i,order[(k+1)%order.length]),0);
 let t=((time+r.phase)%cycle+cycle)%cycle;
 for(let k=0;k<order.length;k++){
  const i=order[k],j=order[(k+1)%order.length],path=leg(i,j),d=duration(i,j),dir=i<j?1:-1;
  if(t<r.dwell){
   let heading=legPose(path,0).yaw,open=(t-.4)/1.1;
   if(r.kind==='ferry'){const prev=order[(k+order.length-1)%order.length],incoming=legPose(leg(prev,i),1).yaw,u=Math.max(0,Math.min(1,t/4));
    heading=incoming+Math.atan2(Math.sin(heading-incoming),Math.cos(heading-incoming))*u*u*(3-2*u);open=(t-4)/1.1;}
   return {...r.stops[i],yaw:heading,direction:dir,doors:Math.max(0,Math.min(1,open,(r.dwell-t-.4)/1.1)),stop:i,next:j,seconds:r.dwell-t,speed:0};
  }
  t-=r.dwell;if(t<d){const u=t/d,f=u*u*(3-2*u);return {...legPose(path,f),direction:dir,doors:0,next:j,seconds:d-t,speed:6*u*(1-u)*legLength(path)/d};}t-=d;
 }
 return {...r.stops[0],yaw:0,direction:1,doors:0,next:0,seconds:0,speed:0};
}
export function travelSignal(route:TravelRoute,time:number,driver?:TravelDriver):'STOP'|'CAUTION'|'CLEAR'{
 if(driver?.route.id===route.id)return driver.signal;
 if(route.through){const p=travelPose(route,time);return p.stop!==undefined?'STOP':p.seconds<18?'CAUTION':'CLEAR';}
 const p=travelPose(route,time);return p.stop!==undefined?'STOP':p.seconds<18?'CAUTION':'CLEAR';
}
export function travelBoarding(p:StationWalkPose,time:number,routes=travelRoutesNear(p.progress)):{route:TravelRoute;stop:TravelStop}|undefined{
 for(const r of routes){const pose=travelPose(r,time);if(pose.stop===undefined||pose.doors<.95)continue;const s=r.stops[pose.stop];const access=r.kind==='metro-cross'?{...s.access,y:s.y}:s.access;if(Math.abs(p.y-access.y)<.3&&Math.hypot(p.x-access.x,p.progress-access.progress)<3.2)return {route:r,stop:s};}
}
export function createTravelRide(r:TravelRoute):TravelRide{const cabin=newCabin();if(r.kind==='taxi')cabin.seated=true;return {route:r,cabin};}
export function travelRideView(ride:TravelRide,time:number,view:StationWalkPose,f=0,s=0,dt=0):StationWalkPose{
 const p=travelPose(ride.route,time),r=ride.route;
 const relative=ride.lastYaw===undefined?0:Math.atan2(Math.sin(p.yaw-ride.lastYaw),Math.cos(p.yaw-ride.lastYaw));
 ride.lastYaw=p.yaw;view={...view,yaw:view.yaw+relative};
 return moveCabin(ride.cabin,{...p,floor:p.y+(r.kind==='ferry'?1.1:r.kind==='airplane'?.85:.22)},view,r.length-1.6,r.kind==='taxi'?.4:r.kind==='ferry'?3.5:.7,f,s,dt);
}
export function travelExit(ride:TravelRide,time:number,view:StationWalkPose):StationWalkPose|undefined{
 const p=travelPose(ride.route,time);if(p.stop===undefined||p.doors<.95)return;
 const s=ride.route.stops[p.stop],a=ride.route.kind==='metro-cross'?{...s.access,y:s.y}:s.access;return {...view,...a};
}
export function networkLift(p:StationWalkPose,routes=travelRoutesNear(p.progress)):{stop:TravelStop;destination:TravelPoint}|undefined{
 for(const r of routes)if(r.kind==='metro-cross')for(const s of r.stops){
  if(Math.abs(p.y-s.y)<.25&&Math.hypot(p.x-s.access.x,p.progress-s.access.progress)<2.2)return {stop:s,destination:s.transfer??s.access};
  if(Math.abs(p.y-s.access.y)<.25&&Math.hypot(p.x-s.access.x,p.progress-s.access.progress)<2.2)return {stop:s,destination:{...s.access,y:s.y}};
  if(s.transfer&&Math.abs(p.y-s.transfer.y)<.25&&Math.hypot(p.x-s.transfer.x,p.progress-s.transfer.progress)<2.2)return {stop:s,destination:{...s.access,y:s.y}};
 }
}
export function networkPlatform(p:StationWalkPose,maxStep=.24):number|undefined{
 for(const r of travelRoutesNear(p.progress))if(r.kind==='metro-cross')for(const s of r.stops){
  if(Math.abs(p.y-s.y)<=maxStep&&Math.abs(p.x-s.x-3.1)<1.9&&Math.abs(p.progress-s.progress)<r.length/2+4)return s.y;
 }
}
/** World-space shared terminal geometry. Simple shells have walkable doorways. */
const staticCache=new Map<number,RuralBox[]>();
export function networkBuildings(id:number):RuralBox[]{
 const saved=staticCache.get(id);if(saved)return saved;
 const out:RuralBox[]=[];
 const box=(name:string,x:number,p:number,y:number,width:number,height:number,length:number,color:number,solid=false,yaw=0)=>out.push({id:`network:${id}:${name}:${out.length}`,x,progress:p,y,width,height,length,color,solid,yaw});
 const hall=(label:string,x:number,p:number,w:number,l:number)=>{box(label+'-floor',x,p,.035,w,.07,l,0xb7c4c6);box(label+'-roof',x,p,5,w,.45,l,0x718a98,true);
  if(label==='airport-terminal'){
   const left=x-w/2,right=x+w/2,door=x+9;
   box(label+'-rear-west',(left+door-2)/2,p+l/2,2.4,door-2-left,4.8,.4,0xa9bbc2,true);
   box(label+'-rear-east',(right+door+2)/2,p+l/2,2.4,right-door-2,4.8,.4,0xa9bbc2,true);
  }else box(label+'-rear',x,p+l/2,2.4,w,4.8,.4,0xa9bbc2,true);
  for(const d of [-1,1]){box(label+'-side',x+d*w/2,p,2.4,.4,4.8,l,0xa9bbc2,true);box(label+'-front',x+d*(w/4+2),p-l/2,2.4,w/2-4,4.8,.4,0x9eaeb7,true);box(label+'-desk',x+d*w/4,p+3,.6,6,1.2,2,0x7d8f95,true);}
 };
 const a=airportLocation(id),h=portLocation(id);
 hall('airport-terminal',a.x-21,a.progress-34,42,46);
 for(const f of airportFacilities(id)){
  if(f.stage==='gate')continue;
  box('airport-'+f.stage+'-counter',f.x,f.progress+1.5,.65,5.4,1.3,1.2,0x587787,true);
  box('airport-'+f.stage+'-display',f.x,f.progress+1.6,1.65,2.4,.65,.18,0x243b51);
 }
 // Queue barriers at the check-in and security area, clear of the central aisle.
 for(const x of [a.x-36,a.x-28,a.x-14,a.x-6])for(const p of [a.progress-49,a.progress-46]){
  box('airport-queue-post',x,p,.55,.13,1.1,.13,0x71808a,true);
 }
 box('airport-baggage-belt',a.x-33,a.progress-22,.42,7,.84,2.2,0x384950,true);
 box('airport-security-scanner',a.x-8,a.progress-25,1.3,1.5,2.6,1.2,0x819ca8,true);
 box('airport-gate-walkway',a.x-12,a.progress-5,.08,4,.12,18,0x9ca8aa);
 for(const dx of [-2,2])box('airport-gate-rail',a.x-12+dx,a.progress-5,.54,.11,.95,18,0x70818a,true);
 box('airport-apron',a.x+12,a.progress+65,.033,108,.07,300,0x858d90);
 // Second gate apron, marked taxi paths and waiting shelter.
 box('airport-gate-b-canopy',a.x-20,a.progress+86,3.8,9,.25,18,0x8c9da7,true);
 for(const d of [-1,1])box('airport-gate-b-post',a.x-24,a.progress+86+d*8,1.8,.22,3.6,.22,0x5c737c,true);
 box('airport-runway-b',a.x+84,a.progress,.07,23,.08,1320,0x41494f);
 for(let p=a.progress-630;p<a.progress+650;p+=45)box('runway-b-stripe',a.x+84,p,.124,.65,.025,23,0xe5e8e8);
 for(const d of [-1,1])box('runway-b-edge',a.x+84+d*10.8,a.progress,.12,.19,.02,1320,0xffffff);
 for(const n of [0,86,120])for(const d of [-1,1])box('apron-guide',a.x+18,a.progress+n+d*6,.091,44,.025,.17,0xe3c86c);
 for(let n=0;n<6;n++)box('airport-apron-cart',a.x-45+(n%3)*3.2,a.progress+55+Math.floor(n/3)*4,.65,2.4,1.3,1.6,0xc0ad69,true);
 box('airport-runway',a.x+46,a.progress,.07,25,.08,1320,0x41494f);
 for(let p=a.progress-630;p<a.progress+650;p+=45)box('runway-stripe',a.x+46,p,.124,.65,.025,23,0xe5e8e8);
 for(const d of [-1,1]){box('runway-edge',a.x+46+d*11.8,a.progress,.12,.19,.02,1320,0xffffff);box('hangar',a.x-64,a.progress+d*92,5,32,10,32,0xa3a9aa,true);}
 box('airport-tower',a.x-52,a.progress-70,16,7,32,7,0x94a2a8,true);box('tower-cab',a.x-52,a.progress-70,33,12,5,12,0x577281,true);
 // Western dock: navigable water on an otherwise flat terrain plane, with
 // distinct quay and gate. The walkway cannot enter the water rectangle.
 box('harbour-water',h.x-80,h.progress,.045,130,.08,1100,0x35798e);
 box('harbour-quay',h.x-6,h.progress,.08,22,.13,1100,0xb0aaa0);
 hall('harbour-terminal',h.x+16,h.progress-27,30,30);
 for(const d of [-1,1]){box('dock',h.x-15,h.progress+d*420,.16,10,.3,30,0x9c9b8e);
  box('vehicle-loading-lane',h.x+7,h.progress+d*420,.072,27,.10,7,0x505c64);
  for(const z of [-3.35,3.35])box('vehicle-loading-line',h.x+7,h.progress+d*420+z,.135,27,.02,.15,0xf5c866);
  for(let n=0;n<6;n++)box('vehicle-loading-crossbar',h.x-4+n*.85,h.progress+d*420,.14,.35,.02,6.6,0xf1df9d);
  box('crane-base',h.x+10,h.progress+d*255,9,3,18,3,0xba8e39,true);box('crane-arm',h.x-11,h.progress+d*255,19,45,2,2,0xd4a446);for(let n=0;n<6;n++)box('container',h.x+5+n%3*8,h.progress+d*330+Math.floor(n/3)*8,1.3,7,2.6,6,[0x9b453b,0x386f90,0x859e53][n%3],true);}
 staticCache.set(id,out);if(staticCache.size>12)staticCache.delete(staticCache.keys().next().value!);return out;
}
export function waterAt(p:TravelPoint):boolean{
 const h=portLocation(travelRegion(p.progress));return Math.abs(p.progress-h.progress)<550&&p.x<h.x-17.5&&p.x>h.x-145;
}
export function closestTravelStops(p:TravelPoint,limit=8):{route:TravelRoute;stop:TravelStop;distance:number}[]{
 return travelRoutesNear(p.progress).flatMap(route=>route.stops.map(stop=>({route,stop,distance:Math.hypot(p.x-stop.access.x,p.progress-stop.access.progress)}))).sort((a,b)=>a.distance-b.distance).slice(0,limit);
}

/** Manual rail driving on the same surveyed route as the automatic service.
 * Power and brake are supervised by the distance to the next platform. */
export class TravelDriver {
 readonly route:TravelRoute;
 index=0;direction:1|-1=1;distance=0;speed=0;doors=1;doorTarget=1;dwell=0;served=0;notice='Boarding · wait, then close doors';
 private part:TravelPoint[]=[];
 readonly interlocking=new StationInterlocking();
 elapsed=0;scheduled=0;delay=0;
 constructor(route:TravelRoute){this.route=route;}
 get platform(){return this.route.platform??1;}
 get canSelectPlatform(){return !!this.route.bypass&&this.atStop&&(this.index===0||this.index===this.route.stops.length-1)&&this.doors>.95&&!this.interlocking.locked(this.route.id);}
 selectPlatform(platform:PlatformTrack){
  if(!this.canSelectPlatform)return false;
  const variant=regionalPlatformRoute(this.route,platform);this.route.platform=platform;this.route.stops=variant.stops;this.route.legs=variant.legs;this.notice='Route set · Platform '+platform;return true;
 }
 private reserve(){
  if(!this.route.bypass)return true;
  return this.interlocking.reserve(this.route.id,[this.index===0||this.index===1&&this.direction===-1?'approach':'exit',this.platform===1?'platform-1':'platform-2']);
 }
 snapshot(){return {id:this.route.id,platform:this.platform,index:this.index,direction:this.direction,distance:this.distance,speed:this.speed,doors:this.doors,doorTarget:this.doorTarget,dwell:this.dwell,served:this.served,onLeg:!this.atStop,elapsed:this.elapsed,scheduled:this.scheduled,phase:this.route.phase};}
 restore(state:ReturnType<TravelDriver['snapshot']>){
  if(state.id!==this.route.id||!Number.isInteger(state.index)||state.index<0||state.index>=this.route.stops.length||![-1,1].includes(state.direction))return false;
  if(this.route.bypass){const v=regionalPlatformRoute(this.route,state.platform);this.route.platform=state.platform;this.route.stops=v.stops;this.route.legs=v.legs;}
  this.route.phase=state.phase;this.index=state.index;this.direction=state.direction;this.speed=0;this.doors=state.onLeg?0:state.doors;this.doorTarget=state.onLeg?0:state.doorTarget;this.dwell=state.dwell;this.served=state.served;this.elapsed=state.elapsed;this.scheduled=state.scheduled;
  if(state.onLeg){const next=state.index+state.direction;if(next<0||next>=this.route.stops.length)return false;
   this.part=state.direction===1?this.route.legs[state.index]:[...this.route.legs[next]].reverse();this.distance=Math.min(Math.max(0,state.distance),legLength(this.part));this.reserve();
  }else if(this.route.bypass&&state.index===1)this.interlocking.reserve(this.route.id,[this.platform===1?'platform-1':'platform-2']);
  this.notice='Saved service restored · stationary';return true;
 }
 get atStop(){return this.part.length===0;}
 get next(){return this.atStop?this.index:this.index+this.direction;}
 get remaining(){return this.atStop?0:Math.max(0,legLength(this.part)-this.distance);}
 get signal(){return this.atStop||this.doors>.01?'STOP':this.remaining<Math.max(20,this.speed*this.speed/2.5+12)?'CAUTION':'CLEAR';}
 get pose():TravelPose{
  if(this.atStop){const i=this.index,j=i+this.direction;if(j<0||j>=this.route.stops.length){const path=this.direction===1?[...this.route.legs[i-1]].reverse():this.route.legs[0];return {...this.route.stops[i],yaw:legPose(path,0).yaw,direction:this.direction,doors:this.doors,stop:i,next:i,seconds:0,speed:0};}
   const path=i<j?this.route.legs[i]:[...this.route.legs[j]].reverse();return {...this.route.stops[i],yaw:legPose(path,0).yaw,direction:this.direction,doors:this.doors,stop:i,next:j,seconds:0,speed:0};}
  return {...legPose(this.part,this.distance/legLength(this.part)),direction:this.direction,doors:0,next:this.next,seconds:this.remaining/Math.max(1,this.speed),speed:this.speed};
 }
 toggleDoors(){
  if(!this.atStop)return false;
  if(this.doorTarget===0){this.doorTarget=1;this.dwell=0;this.notice='Passenger exchange';this.served++;return true;}
  if(this.dwell<3){this.notice='Wait for passengers';return false;}this.doorTarget=0;this.notice='Doors closing';return true;
 }
 step(dt:number,power:number,brake:number){
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);this.elapsed+=dt;
  this.doors=Math.max(0,Math.min(1,this.doors+(this.doorTarget?1:-1)*dt/1.1));
  if(this.doors>0||this.doorTarget){this.speed=0;if(this.doors===1)this.dwell+=dt;return;}
  if(this.atStop){
   if(this.dwell<3)return;
   if(this.index+this.direction<0||this.index+this.direction>=this.route.stops.length)this.direction=this.direction===1?-1:1;
   if(!this.reserve()){this.notice='Signal STOP · route occupied';return;}
   this.part=this.direction===1?this.route.legs[this.index]:[...this.route.legs[this.index-1]].reverse();this.distance=0;this.dwell=0;this.scheduled=this.elapsed+legLength(this.part)/(this.route.speed*.68)+10;this.notice='Route locked · signal clear';
  }
  const max=Math.min(this.route.speed,Math.sqrt(2*1.35*this.remaining));this.speed=Math.min(max,Math.max(0,this.speed+(brake>0?-brake*1.9:power>0?power*.95:-.08)*dt));
  this.distance=Math.min(legLength(this.part),this.distance+this.speed*dt);
  if(this.remaining<.06){this.index+=this.direction;this.part=[];this.distance=0;this.speed=0;this.delay=this.elapsed-this.scheduled;this.interlocking.release(this.route.id);if(this.route.bypass&&this.index===1)this.interlocking.reserve(this.route.id,[this.platform===1?'platform-1':'platform-2']);this.notice='Open doors at the platform';}
 }
 camera(view:Pick<StationWalkPose,'yaw'|'pitch'>):StationWalkPose{
  const p=this.pose,d=this.route.length/2-2;
  return {...view,x:p.x-Math.sin(p.yaw)*d,progress:p.progress+Math.cos(p.yaw)*d,y:p.y+.22};
 }
 exit(view:StationWalkPose):StationWalkPose|undefined{
  if(!this.atStop||this.doors<.95)return;const s=this.route.stops[this.index];return {...view,...s.access,y:this.route.kind==='metro-cross'?s.y:s.access.y};
 }
 handoff(time:number){
  const n=this.route.stops.length,order=[...Array.from({length:n},(_,i)=>i),...Array.from({length:n-2},(_,i)=>n-2-i)];
  let offset=0;for(let k=0;k<order.length;k++){const i=order[k],j=order[(k+1)%order.length];if(i===this.index&&(Math.sign(j-i)===this.direction||i===0||i===n-1)){this.route.phase=offset+4-time;return;}
   offset+=this.route.dwell+Math.max(9,legLength(this.route.legs[Math.min(i,j)])/this.route.speed*1.52);}
 }
}

/** Road access is evaluated only well outside the motorway corridor. */
export function networkDriveArea(progress:number,x:number,margin=0):boolean{
 if(Math.abs(x)<1050)return false;
 const id=travelRegion(progress),a=airportLocation(id),h=portLocation(id);
 if(Math.abs(progress-a.progress)<680+margin&&Math.abs(x-a.x)<110+margin)return true;
 if(Math.abs(progress-h.progress)<560+margin&&x>=h.x-17-margin&&x<=h.x+100+margin)return true;
 for(const r of travelRoutesNear(progress))if(r.kind==='taxi'||r.kind==='coach')for(const leg of r.legs)for(let i=1;i<leg.length;i++){
 const a=leg[i-1],b=leg[i],dx=b.x-a.x,dp=b.progress-a.progress,t=Math.max(0,Math.min(1,((x-a.x)*dx+(progress-a.progress)*dp)/(dx*dx+dp*dp||1)));
 if(Math.hypot(x-a.x-t*dx,progress-a.progress-t*dp)<3+margin)return true;
 }
 return false;
}

export type AirportStage='check-in'|'baggage'|'security'|'gate';
export interface AirportFacility extends TravelPoint {stage:AirportStage;name:string}
export function airportFacilities(id:number):AirportFacility[]{
 const a=airportLocation(id);
 return [
  {...point(a.x-31,a.progress-47),stage:'check-in',name:'Check-in'},
  {...point(a.x-10,a.progress-47),stage:'baggage',name:'Baggage drop'},
  {...point(a.x-10,a.progress-29),stage:'security',name:'Security'},
  {...point(a.x-5.5,a.progress+2),stage:'gate',name:'Gate A'},
  {...point(a.x-14,a.progress+88),stage:'gate',name:'Gate B'}
 ];
}
/** Request taxi poses share the normal cabin, exit and rendering APIs. A
 * requested taxi waits indefinitely for its passenger before departing. */
function taxiPose(r:TravelRoute,time:number):TravelPose{
 const q=r.request!,waiting=time>=q.arrival&&q.depart===undefined,depart=q.depart;
 const path=r.legs[0],total=legLength(path),duration=Math.max(10,total/r.speed*1.52);
 if(time<q.arrival){const f=Math.max(0,Math.min(1,(time-q.requested)/(q.arrival-q.requested))),a=legPose(q.approach,f*f*(3-2*f));return {...a,direction:1,doors:0,next:0,seconds:q.arrival-time,speed:6*f*(1-f)*legLength(q.approach)/(q.arrival-q.requested)};}
 if(waiting||depart!==undefined&&time<depart)return {...q.pickup,yaw:legPose(path,0).yaw,direction:1,doors:1,stop:0,next:1,seconds:0,speed:0};
 const t=Math.max(0,time-(depart??time)),u=Math.min(1,t/duration);
 if(u>=1)return {...q.destination,yaw:legPose(path,1).yaw,direction:1,doors:1,stop:1,next:1,seconds:0,speed:0};
 return {...legPose(path,u*u*(3-2*u)),direction:1,doors:0,next:1,seconds:duration-t,speed:6*u*(1-u)*total/duration};
}
