import { GARAGE_ENTRY, GARAGE_END, GARAGE_HALF, GARAGE_DECK_HALF, garageFloor, garageRamps, rampHeight, type Garage, type GarageBay } from '../core/garage.ts';

const RADIUS = 5;
const LANDING = 4;
const RAMP_CENTER = (GARAGE_HALF + GARAGE_DECK_HALF) / 2;
const ramps = garageRamps();
interface Waypoint { u: number; v: number; level: number; ramp?: number }
export interface GarageRoutePose { u: number; v: number; y: number; du: number; dv: number; reverse: boolean }
interface Segment { length: number; pose: (t: number) => GarageRoutePose }
export interface GarageRoute { length: number; segments: readonly Segment[] }

const point = (u: number, v: number, level: number, ramp?: number): Waypoint => ({u,v,level,ramp});
const unit = (a: Waypoint, b: Waypoint) => {
  const length = Math.hypot(b.u-a.u,b.v-a.v);
  return {u:(b.u-a.u)/length,v:(b.v-a.v)/length,length};
};
/** The local access lane starts inside the village approach, not on the main carriageway. */
export const garageArrivalU = (g: Garage) => -g.approach+7;

function elevation(u:number,v:number,level:number,ramp?:number):number {
  if (u < GARAGE_ENTRY && level === 1 && Math.abs(v)<=4.5) return u<=0?0:rampHeight(ramps[0],u) ?? garageFloor(1);
  if (ramp !== undefined && Math.abs(v)>=GARAGE_DECK_HALF) return rampHeight(ramps[ramp],u) ?? garageFloor(level);
  return garageFloor(level);
}
function straight(a:Waypoint,b:Waypoint,reverse=false):Segment {
  const d=unit(a,b),ramp=a.ramp===b.ramp?a.ramp:undefined;
  return {length:d.length,pose:t=>{
    const u=a.u+(b.u-a.u)*t,v=a.v+(b.v-a.v)*t;
    return {u,v,y:elevation(u,v,a.level,ramp),du:d.u,dv:d.v,reverse};
  }};
}
function arc(a:Waypoint,b:Waypoint,c:Waypoint,reverse=false):Segment {
  const d=unit(a,b),e=unit(b,c),u0=b.u-d.u*RADIUS,v0=b.v-d.v*RADIUS;
  return {length:RADIUS*Math.PI/2,pose:t=>{
    const q=t*Math.PI/2,s=Math.sin(q),k=Math.cos(q),u=u0+RADIUS*(d.u*s+e.u*(1-k)),v=v0+RADIUS*(d.v*s+e.v*(1-k));
    return {u,v,y:elevation(u,v,b.level,b.ramp),du:d.u*k+e.u*s,dv:d.v*k+e.v*s,reverse};
  }};
}
/** Round each orthogonal waypoint with a tangent-continuous five-metre turn. */
function rounded(points:Waypoint[]):Segment[] {
  const out:Segment[]=[];let start=points[0];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1],d=unit(a,b),e=unit(b,c);
    const before={...b,u:b.u-d.u*RADIUS,v:b.v-d.v*RADIUS};
    if(Math.hypot(start.u-before.u,start.v-before.v)>1e-8)out.push(straight(start,before));
    out.push(arc(a,b,c));
    start={...b,u:b.u+e.u*RADIUS,v:b.v+e.v*RADIUS};
  }
  const end=points.at(-1)!;
  if(Math.hypot(start.u-end.u,start.v-end.v)>1e-8)out.push(straight(start,end));
  return out;
}
function waypoints(g:Garage,bay:GarageBay):Waypoint[] {
  const p=[point(garageArrivalU(g),0,1)];
  const near=GARAGE_ENTRY+LANDING,far=GARAGE_END-LANDING;
  if(bay.level>1){
    p.push(point(near,0,1));
    for(let l=1;l<bay.level;l++){
      const odd=l%2===1, v=odd?-RAMP_CENTER:RAMP_CENTER;
      p.push(point(odd?near:far,v,l,l),point(odd?far:near,v,l+1,l));
    }
    p.push(point(bay.level%2===0?far:near,0,bay.level));
  }
  p.push(point(bay.u,0,bay.level),point(bay.u,bay.v,bay.level));
  return p;
}
/** Inbound and outbound use the same physical ramps in opposite directions.
 * Departure backs out of the bay, then drives forward all the way to the surface. */
export function garageVisitRoute(g:Garage,bay:GarageBay,leaving=false):GarageRoute {
  const points=waypoints(g,bay);let segments:Segment[];
  if(!leaving)segments=rounded(points);
  else {
    const end=points.at(-1)!,corner=points.at(-2)!,previous=points.at(-3)!;
    const d=unit(previous,corner),back=point(bay.u+d.u*RADIUS,0,bay.level);
    const before=point(bay.u,Math.sign(bay.v)*RADIUS,bay.level);
    segments=[straight(end,before,true),arc(end,corner,back,true),...rounded([back,...points.slice(0,-2).reverse()])];
  }
  return {segments,length:segments.reduce((n,s)=>n+s.length,0)};
}
export function garageRoutePose(route:GarageRoute,distance:number):GarageRoutePose {
  let s=Math.max(0,distance);
  for(const segment of route.segments){if(s<segment.length)return segment.pose(s/segment.length);s-=segment.length;}
  return route.segments.at(-1)!.pose(1);
}
