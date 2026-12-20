import { EAST_JUNCTION, EAST_COUNTRY, RAMP_LENGTH, rampCenter, rampHalf, rampTouchesMotorway, rampSmooth } from './ramp-profile.ts';
import { LANE_WIDTH, roadCenter, roadSlope } from './driving.ts';

// A bypass between successive service-area junctions, in the same streamed world.
export const RURAL_INTERVAL = 4800;
export const RURAL_FIRST_EXIT = 1800;
export const RURAL_LENGTH = 3400;
export const RURAL_RAMP = RAMP_LENGTH;
export const RURAL_HALF = 4;
const clamp01 = (n:number) => Math.max(0,Math.min(1,n));
const smooth = (n:number) => { const t=clamp01(n); return t*t*t*(10+t*(-15+6*t)); };
export interface RuralRoute {id:number; exit:number; merge:number; village:number; roundabout?:number; signal?:number}
export function ruralRoute(id:number):RuralRoute {
  id=id||0;
  const exit=RURAL_FIRST_EXIT+id*RURAL_INTERVAL;
  return {id,exit,merge:exit+RURAL_LENGTH,village:exit+1840,
    roundabout:((id%3)+3)%3!==1?exit+1200:undefined,signal:((id%3)+3)%3!==2?exit+1840:undefined};
}
export function ruralAt(p:number):RuralRoute|undefined {
  if(!Number.isFinite(p))return;
  const r=ruralRoute(Math.floor((p-RURAL_FIRST_EXIT)/RURAL_INTERVAL));
  return p<=r.merge?r:undefined;
}
export function ruralRoutes(from:number,to:number):RuralRoute[] {
  if(!Number.isFinite(from)||!Number.isFinite(to)||to<from)return [];
  const out:RuralRoute[]=[];
  for(let i=Math.ceil((from-RURAL_FIRST_EXIT-RURAL_LENGTH)/RURAL_INTERVAL);i<=Math.floor((to-RURAL_FIRST_EXIT)/RURAL_INTERVAL);i++)out.push(ruralRoute(i));
  return out;
}
export function ruralCenter(p:number,r:RuralRoute):number {
  const d=p-r.exit, distance=Math.min(d,r.merge-p);
  if(d<RURAL_RAMP || r.merge-p<=RURAL_RAMP)return rampCenter(distance,EAST_JUNCTION);
  const wave=150+22*Math.sin((d-RURAL_RAMP)*Math.PI*2/1500);
  // Fade curvature around the roundabout to create a clear central island.
  const bend=r.roundabout===undefined?1:smooth(Math.abs(p-r.roundabout)/65);
  const center=r.roundabout===undefined?wave: (150+22*Math.sin((r.roundabout-r.exit-RURAL_RAMP)*Math.PI*2/1500))*(1-bend)+wave*bend;
  const anchor=d<RURAL_RAMP+200?EAST_COUNTRY:EAST_JUNCTION;
  return anchor+(center-anchor)*rampSmooth((distance-RURAL_RAMP)/200);
}
export function ruralHalf(p:number,r:RuralRoute):number {
  const distance=Math.min(p-r.exit,r.merge-p);
  if(p-r.exit<RURAL_RAMP || r.merge-p<=RURAL_RAMP)return rampHalf(distance);
  const base=RURAL_HALF+(rampHalf(RURAL_RAMP)-RURAL_HALF)*(1-smooth((distance-RURAL_RAMP)/24));
  // Widen the existing road at the grade-separated junction for vehicles
  // making a perpendicular turn into or out of the bridge.
  return base;
}
/** A two-way alternate route, diverging before the village and reconnecting after it. */
export const SCENIC_HALF = 3.5;
export const SCENIC_SEPARATION = 86;
export const SCENIC_TAPER = 280;
export function scenicRoute(r: RuralRoute) {
  return { start: r.exit + 700, end: r.exit + 2700, village: r.exit + 1550 };
}
export function scenicCenter(p: number, r: RuralRoute): number {
  const b = scenicRoute(r);
  return ruralCenter(p,r) + SCENIC_SEPARATION * smooth(Math.min(p-b.start,b.end-p)/SCENIC_TAPER);
}
export function scenicBand(p: number, r: RuralRoute): readonly [number, number] | undefined {
  const b = scenicRoute(r);
  if (p < b.start || p > b.end) return;
  const c = scenicCenter(p,r);
  return [c-SCENIC_HALF,c+SCENIC_HALF];
}
/** At shared junction pavement the main road's rules take precedence. */
export function onScenicRoad(p: number, offset: number, r: RuralRoute): boolean {
  const b = scenicBand(p,r);
  return !!b && offset >= b[0] && offset <= b[1] && offset > ruralBands(p,r)[1][1];
}
export function scenicSpeedLimit(p: number, r: RuralRoute): 50 | 60 {
  return Math.abs(p-scenicRoute(r).village)<110 ? 50 : 60;
}
/** Full-width independent strips only after the two road surfaces separate. */
export function scenicSeparated(p: number, r: RuralRoute): boolean {
  const b=scenicBand(p,r);
  return !!b && b[0]>ruralBands(p,r)[1][1]+.3;
}

export const ROUND_OUTER=18, ROUND_INNER=9;
/** Split into two continuous strips; the gap is the non-paved central island. */
export function ruralBands(p:number,r:RuralRoute):readonly [readonly [number,number],readonly [number,number]] {
  const c=ruralCenter(p,r), half=ruralHalf(p,r), delta=r.roundabout===undefined?Infinity:Math.abs(p-r.roundabout);
  // Flare the approach near the island so wider vehicles can follow its tangent.
  const approach=half+1.15*smooth((32-delta)/12);
  const outer=delta<ROUND_OUTER?Math.max(approach,Math.sqrt(ROUND_OUTER**2-delta**2)):approach;
  const inner=delta<ROUND_INNER?Math.sqrt(ROUND_INNER**2-delta**2):0;
  return [[c-outer,c-inner],[c+inner,c+outer]];
}
// Village street uses the same global coordinates as the main road and colliders.
export const VILLAGE_SIDE_HALF = 4;
export const VILLAGE_SIDE_REACH = 30;
export const VILLAGE_PAVEMENT_INNER = 4.25;
export const VILLAGE_PAVEMENT_OUTER = 6.2;
export const VILLAGE_PARKING_OFFSET = 7.6;
export function villageSideStreet(p:number,r:RuralRoute):boolean {
  return Math.abs(p-r.village)<VILLAGE_SIDE_HALF;
}
export function villageParking(p:number,r:RuralRoute,side:number):boolean {
  return side===1 ? Math.abs(p-r.village+100)<12 : Math.abs(p-r.village-100)<12;
}
export function villagePavement(p:number,r:RuralRoute):boolean {
  return Math.abs(p-r.village)<175 && !villageSideStreet(p,r);
}
export function villageSideSignalPhase(time:number,id:number):SignalPhase {
  const t=((time+id*7)%46+46)%46;
  // All-red clearance on both ends of the side-road green phase.
  return t>=28&&t<39?'green':t>=39&&t<42?'amber':t>=26&&t<28?'red-amber':'red';
}
export function ruralPaved(p:number,offset:number):boolean {
  const r=ruralAt(p);if(!r)return false;
  const lateral=offset-ruralCenter(p,r);
  return onScenicRoad(p,offset,r) || ruralBands(p,r).some(([l,h])=>offset>=l&&offset<=h) ||
    (villageSideStreet(p,r)&&Math.abs(lateral)<=VILLAGE_SIDE_REACH) ||
    (villageParking(p,r,Math.sign(lateral))&&Math.abs(lateral)>=VILLAGE_PAVEMENT_OUTER&&Math.abs(lateral)<=9);

}
export function ruralOpening(p:number):boolean {
  const r=ruralAt(p);return !!r&&rampTouchesMotorway(Math.min(p-r.exit,r.merge-p));
}
export function ruralSpeedLimit(p:number,r:RuralRoute):30|50|60|100 {
  return Math.abs(p-r.exit-RURAL_RAMP)<55?30:r.roundabout!==undefined&&Math.abs(p-r.roundabout)<65?30:Math.abs(p-r.village)<200?50:Math.min(p-r.exit,r.merge-p)<RURAL_RAMP?60:100;
}
export type SignalPhase='green'|'amber'|'red'|'red-amber';
/** Main-road signal phase, shared by both directions of the Landstraße. */
export function ruralSignalPhase(time:number,id:number):SignalPhase {
  const t=((time+id*7)%46+46)%46;
  return t<23?'green':t<26?'amber':t<44?'red':'red-amber';
}
export function ruralSignalStops(phase:SignalPhase):boolean {return phase!=='green';}
export function ruralWorldX(p:number,o:number):number {return roadCenter(p)+o*Math.hypot(1,roadSlope(p));}
/** Houses and island obstacles use the same coordinates for renderer and physics. */
export interface RuralBox {id:string;progress:number;x:number;y:number;yaw:number;width:number;height:number;length:number;color:number;solid:boolean}
export function ruralBoxes(r:RuralRoute):RuralBox[] {
  const result:RuralBox[]=[];
  for(let i=0;i<8;i++)for(const side of [-1,1]) {
    const p=r.village-140+i*40, o=ruralCenter(p,r)+side*(13+(i%2)*2), x=ruralWorldX(p,o), yaw=-Math.atan(roadSlope(p));
    result.push({id:`rural:${r.id}:house:${i}:${side}`,progress:p,x,y:2.5,yaw,width:8,height:5,length:10,color:[0xe4d6bd,0xe8e0d3,0xd6b99c,0xd4d6cc][i%4],solid:true});
    result.push({id:`rural:${r.id}:roof:${i}:${side}`,progress:p,x,y:5.35,yaw,width:9,height:.7,length:11,color:0x854b3c,solid:false});
    // Road-facing facade details. Use the local rotation so they remain on the wall.
    const detail=(name:string,localX:number,localZ:number,y:number,width:number,height:number,length:number,color:number)=>{
      result.push({id:`rural:${r.id}:${name}:${i}:${side}`,progress:p+localX*Math.sin(yaw)-localZ*Math.cos(yaw),x:x+localX*Math.cos(yaw)+localZ*Math.sin(yaw),y,yaw,width,height,length,color,solid:false});
    };
    for(const z of [-3,3]) for(const y of [1.8,3.65]) detail(`window:${z}:${y}`,-side*4.03,z,y,.09,1.15,1.55,0x466270);
    detail('door',-side*4.04,0,1.05,.1,2.1,1.25,0x795b44);
    if(i===2&&side===1){ // bakery with a shopfront and striped awning
      detail('shopfront',-side*4.09,0,1.7,.14,2.1,5.5,0x608b94);
      for(let z=-3;z<3;z+=.6)detail(`awning:${z}`,-side*4.65,z,2.95,1.3,.16,.6,Math.round(z*10)%12===0?0xe6dfc2:0x9a4638);
      detail('bakery-sign',-side*4.08,0,3.6,.12,.65,4,0xecd5a3);
    }
    if(i===6&&side===1){ // church tower, physically solid above the main building
      result.push({id:`rural:${r.id}:church-tower`,progress:p,x,y:7.1,yaw,width:3.5,height:4.2,length:3.5,color:0xe4ded0,solid:true});
      result.push({id:`rural:${r.id}:church-cap`,progress:p,x,y:9.65,yaw,width:3.8,height:.9,length:3.8,color:0x605d59,solid:false});
      detail('church-window',-side*4.08,0,3.55,.1,2.1,1.3,0x354c60);
    }
  }
  // Bus shelter outside the sidewalk, with open front and a bench.
  for(const side of [1,-1] as const){
    const stop=r.village+side*76, sx=ruralWorldX(stop,ruralCenter(stop,r)+side*8), yaw=-Math.atan(roadSlope(stop));
    const suffix=side===1?'':':reverse';
    result.push({id:`rural:${r.id}:bus-roof${suffix}`,progress:stop,x:sx,y:2.55,yaw,width:2,height:.18,length:4.3,color:0x536c72,solid:false});
    result.push({id:`rural:${r.id}:bus-back${suffix}`,progress:stop,x:sx+side*.85*Math.cos(yaw),y:1.3,yaw,width:.18,height:2.6,length:4.1,color:0x79999d,solid:true});
    result.push({id:`rural:${r.id}:bus-bench${suffix}`,progress:stop,x:sx+side*.45*Math.cos(yaw),y:.48,yaw,width:.65,height:.16,length:2.7,color:0x80684c,solid:true});
  }
  if(r.roundabout!==undefined){const p=r.roundabout;result.push({id:`rural:${r.id}:island`,progress:p,x:ruralWorldX(p,ruralCenter(p,r)),y:.5,yaw:0,width:8,height:1,length:8,color:0x77845d,solid:true});}
  // Small hamlet along the scenic road. Boxes are shared by rendering and physics.
  const hamlet=scenicRoute(r).village;
  for(let i=0;i<3;i++)for(const side of [-1,1]) {
    const p=hamlet+(i-1)*55, c=scenicCenter(p,r), x=ruralWorldX(p,c+side*12);
    const yaw=-Math.atan((ruralWorldX(p+.5,scenicCenter(p+.5,r))-ruralWorldX(p-.5,scenicCenter(p-.5,r))));
    const id=`rural:${r.id}:hamlet:${i}:${side}`;
    result.push({id,progress:p,x,y:2.3,yaw,width:7,height:4.6,length:9,color:[0xe4d6bd,0xd4d6cc,0xe8e0d3][i],solid:true});
    result.push({id:id+':roof',progress:p,x,y:4.95,yaw,width:8,height:.7,length:10,color:0x854b3c,solid:false});
  }
  return result;
}

/** Forward traffic leaves the motorway using the auxiliary lane. At the
 * interchange it turns right onto the crossroad, then left onto the actual
 * two-way Landstraße. A small monotonic progress span represents the transverse
 * segment so the existing streamed traffic system can retain its vehicle IDs. */
export const CROSSING_START = -10;
export const CROSSING_END = 7;
function ordinaryDrivingOffset(p:number,r:RuralRoute):number {
  const distance=Math.min(p-r.exit,r.merge-p), blend=smooth(distance/60);
  const delta=r.roundabout===undefined?Infinity:Math.abs(p-r.roundabout);
  const ring=delta<22?11.6*Math.cos(delta*Math.PI/44)**2:0;
  const lane=ruralCenter(p,r)+Math.min(1.9,ruralHalf(p,r)*.45)*smooth((distance-RURAL_RAMP)/24)+ring;
  return LANE_WIDTH+(lane-LANE_WIDTH)*blend;
}
export function ruralDrivingOffset(p:number,r:RuralRoute):number {
  const j=r.exit+RURAL_RAMP,d=p-j;
  if(d<=CROSSING_START||d>=CROSSING_END)return ordinaryDrivingOffset(p,r);
  const x0=ruralWorldX(j+CROSSING_START,ordinaryDrivingOffset(j+CROSSING_START,r));
  const x1=ruralWorldX(j+CROSSING_END,ordinaryDrivingOffset(j+CROSSING_END,r));
  const R=8;
  let x:number;
  if(d<=-2)x=x0+R-Math.sqrt(Math.max(0,R*R-(d+10)**2));
  else if(d<=-1)x=x0+R+(x1-x0-2*R)*(d+2);
  else x=x1-R+Math.sqrt(Math.max(0,R*R-(d-7)**2));
  return (x-roadCenter(p))/Math.hypot(1,roadSlope(p));
}
/** Convert travelled metres to progress across the two quarter-circle
 * turns and the near-transverse straight. Analytical inversion avoids speed
 * spikes at the vertical tangents of the arcs. */
export function advanceRuralProgress(p:number,distance:number,r:RuralRoute):number {
  if(distance<=0)return p;
  const j=r.exit+RURAL_RAMP,start=j+CROSSING_START,end=j+CROSSING_END;
  if(p>=end||p+distance<=start)return p+distance;
  if(p<start){distance-=start-p;p=start;}
  const R=8,arc=R*Math.PI/2;
  const x0=ruralWorldX(start,ordinaryDrivingOffset(start,r));
  const x1=ruralWorldX(end,ordinaryDrivingOffset(end,r));
  const straight=Math.hypot(x1-x0-2*R,1),d=p-j;
  const position=d<=-2?R*Math.asin(clamp01((d+10)/R)):
    d<=-1?arc+straight*(d+2):arc+straight+R*Math.acos(clamp01((7-d)/R));
  const target=position+distance,total=2*arc+straight;
  if(target>=total)return end+target-total;
  if(target<=arc)return j-10+R*Math.sin(target/R);
  if(target<=arc+straight)return j-2+(target-arc)/straight;
  return j+7-R*Math.cos((target-arc-straight)/R);
}

/** Local traffic stays on the full-width two-way section, away from motorway ramps. */
export const RURAL_LOCAL_MARGIN = RURAL_RAMP + 24;
export function ruralLocalOffset(p:number,r:RuralRoute,direction:1|-1):number {
  return direction===1?ruralDrivingOffset(p,r):2*ruralCenter(p,r)-ruralDrivingOffset(p,r);
}
/** Solid centre line near junctions, villages and their approaches. */
export function ruralPassingAllowed(p:number,r:RuralRoute):boolean {
  return Math.min(p-r.exit,r.merge-p)>RURAL_LOCAL_MARGIN+100 && Math.abs(p-r.village)>280 &&
    (r.roundabout===undefined||Math.abs(p-r.roundabout)>140);
}
