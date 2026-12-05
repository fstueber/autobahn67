import { roadOffset, roadSlope } from '../core/driving.ts';
import { roadX } from '../core/guardrails.ts';
import { serviceSection, oppositeServiceSection, stationWorldOffset, stationLocalOffset, stationDirection } from '../core/road-network.ts';
import type { FuelBay, ServiceArea } from '../core/service-area.ts';
import type { VehicleKind } from './traffic.ts';

export type VisitKind = 'parking' | 'truck' | 'workshop';
export interface VisitDestination { kind: VisitKind; bay: FuelBay; vehicle: VehicleKind }
export interface VisitPoint { progress: number; offset: number; yaw: number; distance: number; reverse: boolean }
/** Deliberately spaced parking assignments leave manoeuvring room and four
 * ordinary car spaces, one truck space and one workshop free for the player. */
export function visitDestinations(area: ServiceArea): VisitDestination[] {
  return [
    ...[area.carParking[1], area.carParking[4]].map(bay => ({kind:'parking' as const,bay,vehicle:'hatchback' as const})),
    {kind:'truck',bay:area.truckParking[0],vehicle:'truck'},
    {kind:'workshop',bay:area.repairBays[0],vehicle:'sedan'}
  ];
}
type Coordinate = [number, number]; // local progress, lateral road offset
const clamp = (t:number) => Math.max(0,Math.min(1,t));
/** Sample curves by arc length in world coordinates; reverse paths preserve
 * the vehicle's forward heading rather than rotating it 180 degrees. */
export function visitRoute(start:number, visit:VisitDestination, leaving:boolean): VisitPoint[] {
  const id=Number(visit.bay.id.split(':')[0]), direction=stationDirection(id);
  const world=(o:number)=>stationWorldOffset(id,o), local=(o:number)=>stationLocalOffset(id,o);
  const progressAt=(d:number)=>start+direction*d;
  const xAt=(d:number,o:number)=>roadX(progressAt(d),world(o));
  const center=(d:number)=>local((direction===1?serviceSection(progressAt(d)):oppositeServiceSection(progressAt(d)))!.center);
  const target=local(roadOffset(visit.bay.x,visit.bay.progress)), bd=direction*(visit.bay.progress-start);
  const route:VisitPoint[]=[];
  function append(d:number,o:number,yaw:number,reverse=false) {
    const progress=progressAt(d), previous=route.at(-1);
    const ds=previous ? Math.hypot(progress-previous.progress,roadX(progress,world(o))-roadX(previous.progress,previous.offset)) : 0;
    if(previous&&ds<1e-7) return;
    route.push({progress,offset:world(o),yaw,distance:(previous?.distance??0)+ds,reverse});
  }
  function curve(a:Coordinate,b:Coordinate,c:Coordinate,e:Coordinate) {
    const n=Math.ceil((Math.hypot(b[0]-a[0],b[1]-a[1])+Math.hypot(c[0]-b[0],c[1]-b[1])+Math.hypot(e[0]-c[0],e[1]-c[1]))*5);
    const xy=(t:number):Coordinate=>[0,1].map(i=>(1-t)**3*a[i]+3*(1-t)**2*t*b[i]+3*(1-t)*t*t*c[i]+t**3*e[i]) as Coordinate;
    for(let i=0;i<=n;i++) {
      const t=i/n,[d,o]=xy(t),[lo,ol]=xy(clamp(t-.0001)),[hi,oh]=xy(clamp(t+.0001));
      append(d,o,-Math.atan2(xAt(hi,oh)-xAt(lo,ol),direction*(hi-lo)));
    }
  }
  function straight(from:number,to:number,offset:number) { curve([from,offset],[from+(to-from)/3,offset],[from+(to-from)*2/3,offset],[to,offset]); }
  // The approach follows the existing ramp and the service through lane.
  for(let d=-120;d<=24;d+=.2) {
    const o=center(d);
    const lo=d-.01,hi=d+.01;
    append(d,o,-Math.atan2(xAt(hi,center(hi))-xAt(lo,center(lo)),direction*(hi-lo)));
  }
  append(24,30,-Math.atan(roadSlope(progressAt(24)))+(direction===-1?Math.PI:0));
  if(visit.kind==='parking') {
    curve([24,30],[35,30],[40,55],[48,55]);
    straight(48,bd-9,55);
    curve([bd-9,55],[bd-3,55],[bd,59],[bd,target]);
  } else if(visit.kind==='truck') {
    straight(24,49,30);
    curve([49,30],[65,30],[76,target],[bd,target]);
  } else {
    straight(24,178,30);
    curve([178,30],[188,30],[190,target],[201,target]);
    straight(201,bd,target);
  }
  const last=route.at(-1)!;
  last.yaw=visit.bay.yaw;
  if(!leaving) return route;
  const retreat=visit.kind==='parking'?24:178;
  const incoming=route.slice();route.length=0;
  if(visit.kind==='truck') {
    straight(bd,124,target);
    curve([124,target],[136,target],[153,30],[165,30]);
    straight(165,224,30);
    route[0].yaw=visit.bay.yaw;
  } else {
    for(let i=incoming.length-1;i>=0;i--) {
      const p=incoming[i]; if(direction*(p.progress-start)<retreat-1e-6) break;
      append(direction*(p.progress-start),local(p.offset),p.yaw,true);
    }
    // The shared endpoint belongs to the forward leg.
    route.at(-1)!.reverse=false;
    straight(retreat,224,30);
  }
  return route;
}
/** Interpolate the sampled path without a frame-rate-dependent pose jump. */
export function visitPose(route:readonly VisitPoint[], distance:number):VisitPoint {
  let lo=0,hi=route.length-1;
  while(lo+1<hi) { const m=(lo+hi)>>1; if(route[m].distance<=distance)lo=m;else hi=m; }
  const a=route[lo],b=route[hi],t=clamp((distance-a.distance)/(b.distance-a.distance||1));
  const turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
  return {progress:a.progress+(b.progress-a.progress)*t,offset:a.offset+(b.offset-a.offset)*t,yaw:a.yaw+turn*t,distance:a.distance+(b.distance-a.distance)*t,reverse:t<1?a.reverse:b.reverse};
}
