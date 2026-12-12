import { EAST_JUNCTION, EAST_COUNTRY, WEST_JUNCTION, RAMP_LENGTH, rampCenter, rampHalf, rampTouchesMotorway } from './ramp-profile.ts';
import { OPPOSITE_CENTER, ROAD_HALF, roadCenter, roadOffset, roadSlope } from './driving.ts';
import { ruralCenter, ruralRoute, RURAL_FIRST_EXIT, RURAL_INTERVAL, RURAL_RAMP, RURAL_LENGTH, type RuralRoute } from './rural-road.ts';

/** A grade-separated junction connects the existing east Landstraße to the
 * westbound (opposite) carriageway. All dimensions are metres. */
export const BRIDGE_HEIGHT = 6;
export const BRIDGE_HALF = 5;
export const BRIDGE_THICKNESS = .55;
export const BRIDGE_WEST = WEST_JUNCTION;
export const WEST_COUNTRY = -185;
export const COUNTRY_HALF = 4;
export const EAST_COUNTRY_LENGTH = 200;
export const BRIDGE_RAMP_LENGTH = RAMP_LENGTH;
export const EAST_ENTRY_START = 0;
const OUTER = OPPOSITE_CENTER - ROAD_HALF;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp01(v); return t*t*(3-2*t); };
const worldX = (p: number, o: number) => roadCenter(p) + o*Math.hypot(1,roadSlope(p));
export interface Interchange { id: number; progress: number; west: number; east: number; highWest: number; highEast: number; exit: number; entry: number }
export function interchange(r: RuralRoute): Interchange {
  const p = r.exit+RURAL_RAMP;
  return {id:r.id,progress:p,west:worldX(p,BRIDGE_WEST),east:worldX(p,EAST_JUNCTION),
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
/** West exit runs towards decreasing progress; west entry runs away from
 * the bridge towards decreasing progress. Both are one-way single lanes. */
export function westBand(p:number,j:Interchange):readonly [number,number]|undefined {
  if(p<j.entry||p>j.exit)return;
  const d=BRIDGE_RAMP_LENGTH-Math.abs(p-j.progress),c=rampCenter(d,WEST_JUNCTION,OPPOSITE_CENTER,-1),h=rampHalf(d);
  return [c-h,c+h];
}
export function westOpening(p:number):boolean {
  const j=interchangeAt(p);return !!j&&rampTouchesMotorway(BRIDGE_RAMP_LENGTH-Math.abs(p-j.progress),WEST_JUNCTION,OPPOSITE_CENTER,-1);
}
/** Forward entry has its own one-way ramp and 300 m acceleration lane. */
export function eastEntryBand(p:number,j:Interchange):readonly [number,number]|undefined {
  if(p<j.progress||p>j.exit)return;
  const d=j.exit-p,c=rampCenter(d,EAST_JUNCTION),h=rampHalf(d);
  return [c-h,c+h];
}
export function eastOpening(p:number):boolean {
  const j=interchangeAt(p);return !!j&&p>=j.progress&&rampTouchesMotorway(j.exit-p);
}
/** The western Landstraße links adjacent interchanges. The eastern
 * continuation is the existing rural route beyond the transverse crossing. */
export function eastCountryBand(p:number,j:Interchange):readonly [number,number]|undefined {
  const d=p-j.progress;if(d<0||d>EAST_COUNTRY_LENGTH)return;
  const c=ruralCenter(p,ruralRoute(j.id));
  return [c-COUNTRY_HALF,c+COUNTRY_HALF];
}
/** Continue the eastern Landstraße instead of forcing the driver onto a
 * one-way motorway entrance. The next transverse junction joins it again. */
export function eastThroughBand(p:number):readonly [number,number]|undefined {
  const first=RURAL_FIRST_EXIT+RURAL_LENGTH-RURAL_RAMP-150;
  const id=Math.floor((p-first)/RURAL_INTERVAL),r=ruralRoute(id);
  const start=r.merge-RURAL_RAMP-150,end=ruralRoute(id+1).exit+RURAL_RAMP;
  if(p<start||p>end)return;
  const c=ruralCenter(start,r)+(EAST_COUNTRY-ruralCenter(start,r))*smooth((p-start)/420);
  return [c-COUNTRY_HALF,c+COUNTRY_HALF];
}
export function crossroadEnds(j:Interchange):readonly [number,number]{
  return [worldX(j.progress,WEST_COUNTRY-COUNTRY_HALF),worldX(j.progress,EAST_COUNTRY+COUNTRY_HALF+2)];
}
export function countryRoad(p:number,offset:number):boolean {
  if(Math.abs(offset-WEST_COUNTRY)<=COUNTRY_HALF)return true;
  const east=eastThroughBand(p);if(east&&offset>=east[0]&&offset<=east[1])return true;
  const j=interchangeAt(p);if(!j)return false;
  const [l,h]=crossroadEnds(j),x=worldX(p,offset);
  return Math.abs(p-j.progress)<=BRIDGE_HALF&&(x>=l&&x<=j.west||x>=j.east&&x<=h);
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
  if(Math.abs(offset-WEST_COUNTRY)<=COUNTRY_HALF+22)return true;
  const east=eastThroughBand(p);if(east&&offset>=east[0]-22&&offset<=east[1]+22)return true;
  const j=interchangeAt(p);if(!j)return false;
  const [left,right]=crossroadEnds(j),x=worldX(p,offset);
  if(Math.abs(p-j.progress)<=20&&x>=left-15&&x<=right+15)return true;
  return [westBand(p,j),eastEntryBand(p,j),eastCountryBand(p,j)].some(b=>!!b&&offset>=b[0]-22&&offset<=b[1]+22)||bridgeFootprint(p,worldX(p,offset),j,15)||countryRoad(p,offset);
}
export function bridgeAllowsHeight(p:number,offset:number,y:number):boolean {
  const j=interchangeAt(p);if(!j)return false;
  const x=worldX(p,offset);
  return bridgeFootprint(p,x,j,2)&&y<=bridgeHeight(j,x)+3;
}
/** Keep generated trees and hills clear of the actual road approaches. */
export function interchangeSceneryClear(p:number,x:number,margin:number):boolean {
  if(Math.abs(x-worldX(p,WEST_COUNTRY))<=COUNTRY_HALF+margin)return true;
  const east=eastThroughBand(p);if(east&&x>=worldX(p,east[0])-margin&&x<=worldX(p,east[1])+margin)return true;
  return interchanges(p-margin,p+margin).some(j=>{
    const [l,h]=crossroadEnds(j);
    if(Math.abs(p-j.progress)<=BRIDGE_HALF+margin&&x>=l-margin&&x<=h+margin)return true;
    const country=eastCountryBand(Math.max(j.progress,Math.min(j.progress+EAST_COUNTRY_LENGTH,p)),j);
    if(country&&p>=j.progress-margin&&p<=j.progress+EAST_COUNTRY_LENGTH+margin&&x>=worldX(p,country[0])-margin&&x<=worldX(p,country[1])+margin)return true;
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
