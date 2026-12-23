import {city,cityAt,cityGridColumns,cityGridRows,cityRegionName} from './city.ts';
import {cityStation} from './city-station.ts';
import {airportFacilities,portLocation,travelRegion,travelRoutes,travelPose,type TravelPoint,type TravelRoute,type TravelStop,type AirportStage} from './travel-network.ts';
import {roadCenter} from './driving.ts';
import type {TrainRide} from './train-ride.ts';
import type {Cabin} from './cabin.ts';
import type {TravelDriver} from './travel-network.ts';
import type {RailOperator} from './rail-operator.ts';
import type {BusService} from './transit.ts';
import type {DeckState} from './ferry-deck.ts';
import type {StationWalkPose} from './station-walking.ts';

export interface Destination extends TravelPoint {id:string;name:string}
const distance=(a:TravelPoint,b:TravelPoint)=>Math.hypot(a.x-b.x,a.progress-b.progress);
const pt=(x:number,progress:number,y=0):TravelPoint=>({x,progress,y});
export function destinations(region:number):Destination[]{
 const out:Destination[]=[];
 for(const side of [-1,1] as const){
  const c=city(region,side),s=cityStation(c),cols=cityGridColumns(c),rows=cityGridRows(c),name=cityRegionName(region,side);
  out.push({id:`${region}:${side}:hbf`,name:name+' Hbf',...pt(s.right-5,s.hallTo+9)},
   {id:`${region}:${side}:zentrum`,name:name+' Zentrum',...pt(cols[6]+6.5,rows[7])},
   {id:`${region}:${side}:messe`,name:name+' Messe',...pt(cols[10]+6.5,rows[10])});
 }
 const a=airportFacilities(region)[0],h=portLocation(region);
 out.push({id:`${region}:airport`,name:'Airport · Check-in',x:a.x,progress:a.progress,y:0},
  {id:`${region}:harbour-south`,name:'Westhafen · Süd',...pt(h.x+6,h.progress-420)},
  {id:`${region}:harbour-north`,name:'Westhafen · Nord',...pt(h.x+6,h.progress+420)});
 return out;
}
export function findDestination(id:string):Destination|undefined{
 const region=Number(id.split(':')[0]);return Number.isSafeInteger(region)&&Math.abs(region)<10000?destinations(region).find(d=>d.id===id):undefined;
}
const nearest=(ns:number[],n:number)=>ns.reduce((a,b)=>Math.abs(a-n)<=Math.abs(b-n)?a:b);
function simplify(points:TravelPoint[]):TravelPoint[]{return points.filter((p,i)=>!i||distance(p,points[i-1])>.05);}
/** Connect through actual orthogonal city streets. The last few metres are
 * access paths to the entrance, not instructions to drive through a building. */
export function cityJourneyPath(a:TravelPoint,b:TravelPoint):TravelPoint[]{
 const c=cityAt(a.progress,a.x,90),d=cityAt(b.progress,b.x,90);
 if(c&&d&&c.id===d.id&&c.side===d.side){
  const cols=cityGridColumns(c),rows=cityGridRows(c),ax=nearest(cols,a.x),ap=nearest(rows,a.progress),bx=nearest(cols,b.x),bp=nearest(rows,b.progress);
  const start=Math.abs(a.x-ax)<=Math.abs(a.progress-ap)?pt(ax,a.progress):pt(a.x,ap);
  const end=Math.abs(b.x-bx)<=Math.abs(b.progress-bp)?pt(bx,b.progress):pt(b.x,bp);
  return simplify([a,start,pt(ax,ap),pt(bx,ap),pt(bx,bp),end,b]);
 }
 // Regional overview follows the bridge approach and motorway corridor; local
 // terminal access is drawn separately from the long-distance connection.
 const path:TravelPoint[]=[a,pt(a.x,c?.progress??a.progress),pt(roadCenter(c?.progress??a.progress),c?.progress??a.progress)];
 const begin=path.at(-1)!.progress,end=d?.progress??b.progress,n=Math.max(1,Math.min(80,Math.ceil(Math.abs(end-begin)/180)));
 for(let i=1;i<=n;i++){const p=begin+(end-begin)*i/n;path.push(pt(roadCenter(p),p));}
 path.push(pt(b.x,end),b);return simplify(path);
}

export interface AirportPass {region:number;stage:number}
export const airportStages:readonly AirportStage[]=['check-in','baggage','security','gate'];
export function airportFacilityNear(p:StationWalkPose){
 return Math.abs(p.y)<.25?airportFacilities(travelRegion(p.progress)).find(f=>distance(f,p)<2.7):undefined;
}
export function advanceAirport(pass:AirportPass|undefined,region:number,stage:AirportStage):AirportPass|undefined{
 const index=airportStages.indexOf(stage);
 if(index===0)return {region,stage:1};
 if(!pass||pass.region!==region||pass.stage!==index)return;
 return {region,stage:index+1};
}
export function airportPassReady(pass:AirportPass|undefined,region:number){return !!pass&&pass.region===region&&pass.stage===airportStages.length;}

/** Each request uses a real line's taxi stands and surveyed roadway, with
 * one selected final destination instead of a repeating fixed timetable. */
export function taxiStandNear(p:TravelPoint):{route:TravelRoute;index:number}|undefined{
 if(Math.abs(p.y)>.3)return;
 for(const r of travelRoutes(travelRegion(p.progress)))if(r.kind==='taxi'){
  const index=r.stops.findIndex(s=>distance(p,s.access)<5.5);if(index>=0)return {route:r,index};
 }
}
export function taxiDestinations(p:TravelPoint):TravelStop[]{
 const stand=taxiStandNear(p);return stand?stand.route.stops.filter((_,i)=>i!==stand.index):[];
}
export function requestTaxi(p:TravelPoint,destination:number,time:number):TravelRoute|undefined{
 const stand=taxiStandNear(p);if(!stand)return;
 const local=stand.route,q=stand.index,options=local.stops.map((s,i)=>({s,i})).filter(v=>v.i!==q),end=options[destination];if(!end)return;
 const pickup=local.stops[q],target=end.s,dir=end.i>q?1:-1,legs:TravelPoint[]=[];
 for(let i=q;i!==end.i;i+=dir){const l=dir===1?local.legs[i]:[...local.legs[i-1]].reverse();legs.push(...l);}
 const path=simplify(legs),a=path[0],b=path[1],l=distance(a,b)||1;
 const approach=[pt(a.x-(b.x-a.x)/l*18,a.progress-(b.progress-a.progress)/l*18),pickup];
 return {...local,id:local.id+':request',name:'Taxi · '+target.name,stops:[pickup,target],legs:[path],phase:0,request:{requested:time,arrival:time+10,approach,pickup,destination:target}};
}
export function boardRequestedTaxi(r:TravelRoute,p:TravelPoint,time:number):boolean{
 if(!r.request||r.request.depart!==undefined||time<r.request.arrival||distance(p,r.stops[0].access)>3.2||Math.abs(p.y)>.3)return false;
 r.request.depart=time+1.5;return true;
}
export const ferryDeckHeight=4.0;
export function ferryLoadingPoint(r:TravelRoute,index:number):TravelPoint{
 const s=r.stops[index],port=portLocation(r.region);return pt(port.x+8,s.progress);
}
export function ferryForCar(p:TravelPoint,time:number):{route:TravelRoute;stop:number}|undefined{
 const route=travelRoutes(travelRegion(p.progress)).find(r=>r.kind==='ferry');if(!route)return;
 const pose=travelPose(route,time);
 if(pose.stop!==undefined&&pose.doors>.95&&pose.seconds>8&&distance(ferryLoadingPoint(route,pose.stop),p)<7&&Math.abs(p.y)<1.5)return {route,stop:pose.stop};
}
export function ferryCarPose(r:TravelRoute,time:number,offset=4):StationWalkPose{
 const v=travelPose(r,time);
 return {x:v.x-Math.sin(v.yaw)*offset,progress:v.progress+Math.cos(v.yaw)*offset,y:ferryDeckHeight,yaw:v.yaw,pitch:0};
}

export type SavedMode='car'|'walk'|'network'|'bus'|'rail';
export interface SavedVehicle extends TravelPoint {yaw:number;kind:'car'|'bus';fuel:number;health:number;temperature:number;distance:number;doubleDecker:boolean;articulated:boolean;engineRunning?:boolean;parkingBrake?:boolean}
export interface GameSave {
 schema:1;version:'0.4.77'|'0.4.87'|'0.4.97';mode:SavedMode;car:SavedVehicle;walk?:StationWalkPose;
 parkedDoor?:TravelPoint;destination?:string;airport?:AirportPass;receipt?:string;
 time:number;routeId?:string;cab?:{along:number;side:number;seated:boolean};
 tripCount:number;vehicleChoice?:string;
 ferry?:{id:string;from:number;along?:number;phase?:number;deck?:DeckState;transfer?:{start:number;from:StationWalkPose;to:StationWalkPose;unload:boolean;fraction:number}};
 routePhase?:number;networkDriver?:ReturnType<TravelDriver['snapshot']>;railOperator?:ReturnType<RailOperator['snapshot']>;
 busProgress?:ReturnType<BusService['saveProgress']>;taxi?:{pickup:TravelPoint;target:string;requested:number;depart?:number};
 train?:TrainRide;urban?:{id:string;cabin?:Cabin};
}
export const SAVE_KEY='trafficworld.game.1';
const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
function pointValid(p:unknown):p is TravelPoint{
 if(!p||typeof p!=='object')return false;const v=p as TravelPoint;
 return bounded(v.x,-3000,3000)&&bounded(v.progress,-48000000,48000000)&&bounded(v.y,-30,200);
}
export function parseSave(raw:string|null):GameSave|undefined{
 if(!raw)return;
 try{
  const v=JSON.parse(raw) as GameSave;
  if(!v||v.schema!==1||!['0.4.77','0.4.87','0.4.97'].includes(v.version)||!['car','walk','network','bus','rail'].includes(v.mode)||!pointValid(v.car))return;
  const c=v.car;
  if(!['car','bus'].includes(c.kind)||!bounded(c.yaw,-1e6,1e6)||!bounded(c.fuel,0,c.kind==='bus'?150:90)||!bounded(c.health,0,100)||!bounded(c.temperature,20,150)||!bounded(c.distance,0,1e10)||typeof c.doubleDecker!=='boolean'||typeof c.articulated!=='boolean')return;
  if(c.engineRunning!==undefined&&typeof c.engineRunning!=='boolean'||c.parkingBrake!==undefined&&typeof c.parkingBrake!=='boolean')return;
 if(!bounded(v.time,0,1e9)||!bounded(v.tripCount,0,1e7)||!Number.isInteger(v.tripCount))return;
  if(v.mode!=='car'&&(!pointValid(v.walk)||!bounded(v.walk.yaw,-1e6,1e6)||!bounded(v.walk.pitch,-1.2,1.2)))return;
  if(v.parkedDoor&&!pointValid(v.parkedDoor))return;
  if(v.destination!==undefined&&(typeof v.destination!=='string'||!findDestination(v.destination)))return;
  if(v.airport&&(!Number.isInteger(v.airport.region)||!bounded(v.airport.region,-10000,10000)||!Number.isInteger(v.airport.stage)||!bounded(v.airport.stage,1,4)))return;
  if(v.receipt!==undefined&&(typeof v.receipt!=='string'||v.receipt.length>180))return;
  if(v.routeId!==undefined&&(typeof v.routeId!=='string'||v.routeId.length>100))return;
  if(v.vehicleChoice!==undefined&&(typeof v.vehicleChoice!=='string'||v.vehicleChoice.length>60))return;
  if(v.cab&&(!bounded(v.cab.along,-100,100)||!bounded(v.cab.side,-5,5)||typeof v.cab.seated!=='boolean'))return;
  if(v.ferry&&(!/^ferry:-?\d+:F$/.test(v.ferry.id)||![0,1].includes(v.ferry.from)||v.ferry.along!==undefined&&!bounded(v.ferry.along,-8,10)))return;
  if(v.taxi&&(!pointValid(v.taxi.pickup)||typeof v.taxi.target!=='string'||v.taxi.target.length>120||!bounded(v.taxi.requested,0,1e9)||v.taxi.depart!==undefined&&!bounded(v.taxi.depart,v.taxi.requested,1e9)))return;
  if(v.train&&(!Number.isInteger(v.train.cityId)||!bounded(v.train.cityId,-10000,10000)||!Number.isInteger(v.train.track)||!bounded(v.train.track,1,6)||!bounded(v.train.doorOffset,-50,50)||![-1,1].includes(v.train.platformSide)))return;
  if(v.urban&&(typeof v.urban.id!=='string'||v.urban.id.length>60||v.urban.cabin&&(!bounded(v.urban.cabin.along,-80,80)||!bounded(v.urban.cabin.across,-5,5)||typeof v.urban.cabin.seated!=='boolean')))return;
  if(v.routePhase!==undefined&&!bounded(v.routePhase,-1e9,1e9))return;
  if(v.ferry?.phase!==undefined&&!bounded(v.ferry.phase,-1e9,1e9))return;
  if(v.ferry?.deck){const d=v.ferry.deck;if(!bounded(d.along,-8,10)||!bounded(d.across,-4,4)||!bounded(d.yaw,-1e6,1e6)||!bounded(d.speed,-5,5))return;}
  if(v.ferry?.transfer){const t=v.ferry.transfer;if(!bounded(t.start,0,v.time)||!pointValid(t.from)||!pointValid(t.to)||![t.from,t.to].every(p=>bounded(p.yaw,-1e6,1e6)&&bounded(p.pitch,-1.2,1.2))||typeof t.unload!=='boolean'||!bounded(t.fraction,0,1))return;}
  if(v.networkDriver){const n=v.networkDriver;if(typeof n.id!=='string'||n.id.length>100||![1,2].includes(n.platform)||!Number.isInteger(n.index)||!bounded(n.index,0,20)||![-1,1].includes(n.direction)||typeof n.onLeg!=='boolean'||![0,1].includes(n.doorTarget)||!bounded(n.doors,0,1)||!bounded(n.distance,0,1e6)||!bounded(n.speed,0,100)||!bounded(n.phase,-1e9,1e9)||![n.dwell,n.served,n.elapsed,n.scheduled].every(x=>bounded(x,0,1e9)))return;}
  if(v.railOperator){const r=v.railOperator;if(typeof r.id!=='string'||r.id.length>100||!bounded(r.x,-3000,3000)||![-1,1].includes(r.direction)||!Number.isInteger(r.nextIndex)||!bounded(r.nextIndex,0,100)||!bounded(r.doors,0,1)||![0,1].includes(r.doorTarget)||![r.elapsed,r.dwell,r.departed,r.scheduled,r.stopsServed,r.trips].every(x=>bounded(x,0,1e9)))return;}
  if(v.busProgress){const b=v.busProgress;if(![-1,1].includes(b.direction)||!Number.isInteger(b.region)||!bounded(b.region,-10000,10000)||!Number.isInteger(b.sequence)||![b.sequence,b.tripStart,b.scheduled].every(x=>bounded(x,0,1e9))||!Array.isArray(b.riders)||b.riders.length>150||b.riders.some(r=>!r||typeof r.id!=='string'||r.id.length>120||!Number.isInteger(r.destination)||!bounded(r.destination,0,1e9)||!bounded(r.color,0,0xffffff))||!Number.isInteger(b.index)||!bounded(b.index,0,100)||!bounded(b.delay,-1e9,1e9)||![b.elapsed,b.completed,b.transported,b.onTime,b.missed].every(x=>bounded(x,0,1e9)))return;}
  return v;
 }catch{return;}
}
