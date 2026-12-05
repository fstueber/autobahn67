import { OPPOSITE_CENTER, ROAD_HALF, LANE_WIDTH, roadCenter, roadOffset, roadSlope } from './driving.ts';
import { ruralCenter, ruralRoute, RURAL_FIRST_EXIT, RURAL_INTERVAL, RURAL_RAMP, type RuralRoute } from './rural-road.ts';

/** A grade-separated junction connects the existing east Landstraße to the
 * westbound (opposite) carriageway. All dimensions are metres. */
export const BRIDGE_HEIGHT = 6;
export const BRIDGE_HALF = 5;
export const BRIDGE_THICKNESS = .55;
export const BRIDGE_WEST = -112;
export const BRIDGE_RAMP_LENGTH = 360;
export const EAST_ENTRY_START = 28;
const EAST_MERGE_CENTER = LANE_WIDTH;
const OUTER = OPPOSITE_CENTER - ROAD_HALF;
const ENTRY = OPPOSITE_CENTER-LANE_WIDTH;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp01(v); return t*t*(3-2*t); };
const worldX = (p: number, o: number) => roadCenter(p) + o*Math.hypot(1,roadSlope(p));
export interface Interchange { id: number; progress: number; west: number; east: number; highWest: number; highEast: number; exit: number; entry: number }
export function interchange(r: RuralRoute): Interchange {
  const p = r.exit+RURAL_RAMP;
  return {id:r.id,progress:p,west:worldX(p,BRIDGE_WEST),east:worldX(p,ruralCenter(p,r)+2),
    highWest:worldX(p,OUTER-8),highEast:worldX(p,ROAD_HALF+12),exit:p+BRIDGE_RAMP_LENGTH,entry:p-BRIDGE_RAMP_LENGTH};
}
export function interchanges(from: number, to: number): Interchange[] {
  if(!Number.isFinite(from)||!Number.isFinite(to)||from>to)return [];
  const first=RURAL_FIRST_EXIT+RURAL_RAMP, result:Interchange[]=[];
  for(let id=Math.ceil((from-first-BRIDGE_RAMP_LENGTH)/RURAL_INTERVAL);id<=Math.floor((to-first+BRIDGE_RAMP_LENGTH)/RURAL_INTERVAL);id++)result.push(interchange(ruralRoute(id)));
  return result;
}
export function interchangeAt(p:number):Interchange|undefined {
  if(!Number.isFinite(p))return;
  const first=RURAL_FIRST_EXIT+RURAL_RAMP,id=Math.round((p-first)/RURAL_INTERVAL);
  if(Math.abs(p-(first+id*RURAL_INTERVAL))>BRIDGE_RAMP_LENGTH)return;
  return interchange(ruralRoute(id));
}
/** The opposite carriageway has a north exit and south entrance, joined by
 * a two-way connector at the west end of the overpass. */
export function westBand(p:number,j:Interchange):readonly [number,number]|undefined {
  if(p<j.entry||p>j.exit)return;
  const t=smooth(Math.min(p-j.entry,j.exit-p)/300), center=ENTRY+(BRIDGE_WEST-ENTRY)*t;
  const half=2.1+(BRIDGE_HALF-2.1)*t;
  return [center-half,center+half];
}
export function westOpening(p:number):boolean {
  const j=interchangeAt(p),b=j&&westBand(p,j);
  return !!b && b[1]>=OUTER-3.5-.4;
}
/** Short on-ramp back to the original carriageway. The existing rural bypass
 * and its distant return ramp remain independent choices. */
export function eastEntryBand(p:number,j:Interchange):readonly [number,number]|undefined {
  const start=j.progress+EAST_ENTRY_START;
  if(p<start||p>j.exit)return;
  const r=ruralRoute(j.id),t=smooth((p-start)/(j.exit-start));
  const center=EAST_MERGE_CENTER+(ruralCenter(p,r)-EAST_MERGE_CENTER)*(1-t);
  return [center-2.25,center+2.25];
}
export function eastOpening(p:number):boolean {
  const j=interchangeAt(p),b=j&&eastEntryBand(p,j);
  return !!b&&b[0]<=ROAD_HALF+3.9;
}
export function bridgeJunction(p:number,j:Interchange):boolean {
  return Math.abs(p-j.progress)<BRIDGE_HALF+2;
}
export function bridgeHeight(j:Interchange,x:number):number {
  if(x<=j.west||x>=j.east)return 0;
  return BRIDGE_HEIGHT*smooth(Math.min((x-j.west)/(j.highWest-j.west),(j.east-x)/(j.east-j.highEast)));
}
/** The same sampled piecewise-linear profile is used for classification,
 * rendering and collision. Heights are exact at the deck sample points. */
export function deckSamples(j:Interchange):number[] {
  const out=[j.west];
  for(const end of [j.highWest,j.highEast,j.east]){
    const start=out[out.length-1],n=Math.ceil((end-start)/2);
    for(let i=1;i<=n;i++)out.push(start+(end-start)*i/n);
  }
  return out;
}
export function bridgeFootprint(p:number,x:number,j:Interchange,margin=0):boolean {
  return Math.abs(p-j.progress)<=BRIDGE_HALF+margin && x>=j.west-margin && x<=j.east+margin;
}
/** Chassis height distinguishes a car on the deck from a car passing below. */
export function onBridge(p:number,offset:number,y=.65):boolean {
  const j=interchangeAt(p);if(!j||!bridgeJunction(p,j))return false;
  const x=worldX(p,offset);
  if(!bridgeFootprint(p,x,j,.05))return false;
  const height=bridgeHeight(j,x);
  return y>=height-.05 && y<=height+2;
}
export function onInterchangeRamp(p:number,offset:number):boolean {
  const j=interchangeAt(p);if(!j)return false;
  return [westBand(p,j),eastEntryBand(p,j)].some(b=>!!b&&offset>=b[0]&&offset<=b[1]);
}
export function interchangeRecoveryArea(p:number,offset:number):boolean {
  const j=interchangeAt(p);if(!j)return false;
  return [westBand(p,j),eastEntryBand(p,j)].some(b=>!!b&&offset>=b[0]-22&&offset<=b[1]+22)||bridgeFootprint(p,worldX(p,offset),j,15);
}
export function bridgeAllowsHeight(p:number,offset:number,y:number):boolean {
  const j=interchangeAt(p);if(!j)return false;
  const x=worldX(p,offset);
  return bridgeFootprint(p,x,j,2)&&y<=bridgeHeight(j,x)+3;
}
/** Keep generated trees and hills clear of the actual road approaches. */
export function interchangeSceneryClear(p:number,x:number,margin:number):boolean {
  return interchanges(p-margin,p+margin).some(j=>{
    if(bridgeFootprint(p,x,j,margin))return true;
    const q=Math.max(j.entry,Math.min(j.exit,p)),b=westBand(q,j)!;
    if(Math.abs(p-q)<=margin && x>=worldX(q,b[0])-margin && x<=worldX(q,b[1])+margin)return true;
    const e=Math.max(j.progress+EAST_ENTRY_START,Math.min(j.exit,p)),a=eastEntryBand(e,j)!;
    return Math.abs(p-e)<=margin&&x>=worldX(e,a[0])-margin&&x<=worldX(e,a[1])+margin;
  });
}
export interface BridgeMesh { vertices: Float32Array; indices: Uint32Array }
/** Closed, upward-facing road prism; guardrails are independent solids so the
 * raycast suspension never rides on top of them. Local Z is origin-progress. */
export function bridgeMesh(j:Interchange,origin:number,part:'deck'|'north'|'south'|'mark'):BridgeMesh {
  const vertices:number[]=[],indices:number[]=[];
  const rail=part==='north'||part==='south',mark=part==='mark';
  // Leave the two at-grade T-junctions unobstructed. Parapets start
  // only after the ramp separates from the longitudinal roads.
  const xs=rail||mark?deckSamples(j).filter(x=>x>=j.west+11&&x<=j.east-11):deckSamples(j);
  const lo=part==='north'?-BRIDGE_HALF:part==='south'?BRIDGE_HALF-.22:mark?-.065:-BRIDGE_HALF;
  const hi=part==='north'?-BRIDGE_HALF+.22:part==='south'?BRIDGE_HALF:mark?.065:BRIDGE_HALF;
  for(const x of xs){
    const h=bridgeHeight(j,x),top=h+(rail?1.05:mark?.012:0),bottom=h-(rail?0:mark?-.01:BRIDGE_THICKNESS);
    for(const [y,z] of [[top,lo],[top,hi],[bottom,lo],[bottom,hi]])vertices.push(x,y,origin-j.progress+z);
  }
  for(let i=0;i<xs.length-1;i++){
    const a=4*i,b=a+4;
    indices.push(a,a+1,b,a+1,b+1,b, a+2,b+2,a+3,a+3,b+2,b+3,
      a,b,a+2,a+2,b,b+2, a+1,a+3,b+1,a+3,b+3,b+1);
  }
  const last=4*(xs.length-1);indices.push(0,2,1,1,2,3,last,last+1,last+2,last+1,last+3,last+2);
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}
export function bridgeMapOffset(j:Interchange,x:number):number{return roadOffset(x,j.progress);}

/** Two abutments and approach piers outside all motorway lanes and rails.
 * Their solid boxes use the same poses in the renderer and Rapier. */
export function bridgeSupports(j:Interchange){
  const supports:{x:number;y:number;width:number;height:number;length:number}[]=[];
  const add=(x:number,width:number,length:number)=>{
    const height=bridgeHeight(j,x)-BRIDGE_THICKNESS;
    if(height>.25)supports.push({x,y:height/2,width,height,length});
  };
  add(j.highWest-1,1.8,BRIDGE_HALF*1.6);add(j.highEast+1,1.8,BRIDGE_HALF*1.6);
  for(let x=j.highWest-22;x>j.west+18;x-=22)add(x,1.1,2.4);
  for(let x=j.highEast+22;x<j.east-18;x+=22)add(x,1.1,2.4);
  return supports;
}
