import type {AdaptiveCitySignals} from './city-signals.ts';
import { cityAvenueHalf, citySpeedZone, citiesNear, cityCrosswalks, cityCrossingSignalPhase, cityFlyoverAt, cityParkingAt, cityStreets, citySignalPhase, citySignalOffset, cityApproachExists, CITY_HALF, CITY_STOP_LINE } from './city.ts';
import { cityStationGarageAt } from './city-station.ts';
import { roadCenter, roadSlope } from './driving.ts';
import { garageExitAtOffset } from './garage-exit.ts';
import { tunnelLimit, tunnelsNear, TUNNEL_LEFT, TUNNEL_RIGHT, TUNNEL_LIMIT } from './tunnel.ts';
import { onBridge, interchangeAt, countryRoad, interchange, eastEntryBand, westBand, EAST_ENTRY_START, bridgeMapOffset } from './interchange.ts';
import { ROAD_HALF } from './driving.ts';
import { roadSurface } from './road-network.ts';
import { ruralAt, onScenicRoad, scenicSpeedLimit, scenicCenter, scenicRoute, SCENIC_HALF, ruralCenter, ruralHalf, ruralRoutes, ruralSpeedLimit, ruralSignalPhase, villageSideSignalPhase, villageSideStreet, RURAL_RAMP, type RuralRoute, type SignalPhase } from './rural-road.ts';

export type Direction = 1 | -1;
export type Limit = 10 | 30 | 50 | 60 | 100 | 120;
export const CAMERA_TOLERANCE = 5; // Game rule, not a real-world enforcement threshold.
export const MAX_OFFENCES = 30;
const motorwayStart = (r: RuralRoute) => r.exit + 650;
const motorwayEnd = (r: RuralRoute) => r.exit + 1050;

export function motorwayLimit(progress: number, direction:Direction=1): 100 | 120 | null {
  const tunnel=tunnelLimit(progress);
  if(tunnel!==null)return tunnel;
  if(direction===-1)return null;
  const r = ruralAt(progress);
  return r && progress >= motorwayStart(r) && progress < motorwayEnd(r) ? 120 : null;
}

/** null means no posted limit (or not on a regulated road). */
export function speedLimitAt(progress: number, offset: number,height=.65): Limit | null {
  const exit=garageExitAtOffset(progress,offset,height);
  if(exit&&!exit.surface)return 30;
  const surface = roadSurface(progress, offset,height);
  if(surface==='garage')return 10;
  if(surface==='interchange'){
    const x=roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress));
    if(cityStationGarageAt(progress,x,height))return 10;
    if(cityParkingAt(progress,x,height))return 10;
    if(cityFlyoverAt(progress,x,height))return 50;
    if(citySpeedZone(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress))))return 50;
    const j=interchangeAt(progress);
    return onBridge(progress,offset,height)||j&&Math.abs(progress-j.progress)<55?30:countryRoad(progress,offset)?100:60;
  }
  if (surface === 'motorway' || surface === 'opposite') return motorwayLimit(progress,surface==='opposite'?-1:1);
  const r = surface === 'rural' ? ruralAt(progress) : undefined;
  if (!r) return null;
  if (onScenicRoad(progress,offset,r)) return scenicSpeedLimit(progress,r);
  if (villageSideStreet(progress, r) && Math.abs(offset - ruralCenter(progress, r)) > 6) return 30;
  return ruralSpeedLimit(progress, r);
}

export interface RegulationSign {
  progress: number; offset: number; direction: Direction; limit: Limit | null;
  /** Side-street signs face transverse traffic rather than the main road. */
  transverse?: boolean;
}
export interface SpeedCamera {
  id: string; progress: number; offset: number; direction: Direction; limit: Limit;
  road: 'motorway' | 'rural';
}

/** Same deterministic geometry is used for rendering and enforcement. */
export function speedCameras(from: number, to: number): SpeedCamera[] {
  return ruralRoutes(from - 1, to + 1).flatMap(r => {
    const p = r.village - 145, q = r.village + 145;
    const cameras: SpeedCamera[] = [
      {id:`${r.id}:motorway`, progress:r.exit+850, offset:ROAD_HALF+4.2, direction:1, limit:120, road:'motorway'},
      {id:`${r.id}:village:forward`, progress:p, offset:ruralCenter(p,r)+6.8, direction:1, limit:50, road:'rural'},
      {id:`${r.id}:village:reverse`, progress:q, offset:ruralCenter(q,r)-6.8, direction:-1, limit:50, road:'rural'},
    ];
    return cameras.filter(c => c.progress >= from && c.progress < to);
  });
}

export function regulationSigns(from: number, to: number): RegulationSign[] {
  const signs: RegulationSign[] = [];
  for (const r of ruralRoutes(from-1,to+1)) {
    signs.push({progress:motorwayStart(r),offset:ROAD_HALF+4.2,direction:1,limit:120},
      {progress:motorwayEnd(r),offset:ROAD_HALF+4.2,direction:1,limit:null});
    const boundaries = [r.exit+RURAL_RAMP+55, r.merge-RURAL_RAMP, r.village-200, r.village+200];
    if (r.roundabout !== undefined) boundaries.push(r.roundabout-65,r.roundabout+65);
    for (const p of boundaries) for (const direction of [1,-1] as const) {
      // Move the existing ramp-end sign away from the new T-junction mouth.
      const q=p===r.exit+RURAL_RAMP?p+11:p;
      signs.push({progress:q,offset:ruralCenter(q,r)+direction*(ruralHalf(q,r)+1.2),direction,
        limit:ruralSpeedLimit(p+direction*.1,r)});
    }
    const j=interchange(r),entry=j.progress+EAST_ENTRY_START+80,exit=j.exit-350;
    signs.push({progress:entry,offset:eastEntryBand(entry,j)![0]-1.5,direction:1,limit:60},
      {progress:exit,offset:westBand(exit,j)![0]-1.5,direction:-1,limit:60},
      {progress:j.progress-8,offset:bridgeMapOffset(j,j.west)+3,direction:1,transverse:true,limit:30},
      {progress:j.progress+8,offset:bridgeMapOffset(j,j.east)-3,direction:-1,transverse:true,limit:30});
    const eastExit=j.progress-55, westExit=j.progress+55;
    signs.push({progress:eastExit,offset:ruralCenter(eastExit,r)+ruralHalf(eastExit,r)+2,direction:1,limit:30},
      {progress:westExit,offset:westBand(westExit,j)![0]-2,direction:-1,limit:30});
    const branch=scenicRoute(r);
    for (const p of [branch.start+140,branch.village-110,branch.village+110,branch.end-140]) {
      for(const direction of [1,-1] as const) signs.push({progress:p,offset:scenicCenter(p,r)+direction*(SCENIC_HALF+1.4),direction,limit:scenicSpeedLimit(p+direction*.1,r)});
    }
    // A ramp has a 60 limit as soon as it separates; place the first sign on
    // the already separate pavement, rather than in a live motorway lane.
    for(const direction of [1,-1] as const) {
      const p=direction===1?r.exit+350:r.merge-350;
      signs.push({progress:p,offset:ruralCenter(p,r)+direction*(ruralHalf(p,r)+1.2),direction,limit:60});
    }
    for(const direction of [1,-1] as const) for(const side of [1,-1] as const) {
      const p=r.village-direction*4.9;
      signs.push({progress:p,offset:ruralCenter(p,r)+side*13,direction,limit:30,transverse:true});
    }
  }
  for(const t of tunnelsNear(from-1,to+1)){
    signs.push({progress:t.start,offset:TUNNEL_RIGHT-.6,direction:1,limit:TUNNEL_LIMIT},
      {progress:t.end,offset:TUNNEL_RIGHT+.7,direction:1,limit:null},
      {progress:t.end,offset:TUNNEL_LEFT+.6,direction:-1,limit:TUNNEL_LIMIT},
      {progress:t.start,offset:TUNNEL_LEFT-.7,direction:-1,limit:null});
  }
  return signs.filter(s=>s.progress>=from&&s.progress<to).sort((a,b)=>a.progress-b.progress);
}

export interface DrivingSample { progress: number; offset: number; speed: number; time: number; height?: number }
export interface DrivingOffence { kind: 'speeding' | 'red-light'; checkpoint: string; progress: number; time: number; speed: number; limit?: Limit }
const interpolate = (a:number,b:number,t:number) => a+(b-a)*t;
function crossing(a:number,b:number,line:number,dir:Direction):number|undefined {
  return dir*(a-line)<0 && dir*(b-line)>=0 ? (line-a)/(b-a) : undefined;
}
const isRed=(phase:SignalPhase)=>phase==='red'||phase==='red-amber';

/** Detect directed crossings of checkpoints, not occupancy of a detection zone.
 * Samples use chassis centre and simulation time. Recovery/teleports are excluded. */
export function detectOffences(a:DrivingSample,b:DrivingSample,signals?:AdaptiveCitySignals):DrivingOffence[] {
  if (![a.progress,a.offset,a.speed,a.time,b.progress,b.offset,b.speed,b.time].every(Number.isFinite) ||
      a.speed<0 || b.speed<0 || b.time<=a.time || b.time-a.time>.1 || Math.hypot(b.progress-a.progress,b.offset-a.offset)>8) return [];
  if(roadSurface(a.progress,a.offset,a.height)==='garage'||roadSurface(b.progress,b.offset,b.height)==='garage')return [];
  const result:DrivingOffence[]=[];
  const from=Math.min(a.progress,b.progress),to=Math.max(a.progress,b.progress);
  const at=(t:number)=>({progress:interpolate(a.progress,b.progress,t),offset:interpolate(a.offset,b.offset,t),time:interpolate(a.time,b.time,t),speed:interpolate(a.speed,b.speed,t),height:interpolate(a.height??.65,b.height??.65,t)});
  for(const camera of speedCameras(from,to+.000001)) {
    const t=crossing(a.progress,b.progress,camera.progress,camera.direction);
    if(t===undefined)continue;
    const s=at(t),r=ruralAt(s.progress);
    if(roadSurface(s.progress,s.offset,s.height)!==camera.road || (camera.road==='rural'&&(!r||onScenicRoad(s.progress,s.offset,r)||camera.direction*(s.offset-ruralCenter(s.progress,r))<0)))continue;
    if(s.speed>camera.limit+CAMERA_TOLERANCE)result.push({kind:'speeding',checkpoint:camera.id,progress:s.progress,time:s.time,speed:s.speed,limit:camera.limit});
  }
  for(const r of ruralRoutes(from-10,to+10)) {
    if(r.signal===undefined)continue;
    for(const direction of [1,-1] as const) {
      const t=crossing(a.progress,b.progress,r.signal-direction*8,direction);
      if(t!==undefined){
        const s=at(t),lateral=direction*(s.offset-ruralCenter(s.progress,r));
        if(lateral>=0&&lateral<=ruralHalf(s.progress,r)&&isRed(ruralSignalPhase(s.time,r.id)))
          result.push({kind:'red-light',checkpoint:`${r.id}:main:${direction}`,progress:s.progress,time:s.time,speed:s.speed});
      }
      // Side-road approaches enter the junction toward the main-road centre.
      const lateralA=a.offset-ruralCenter(a.progress,r),lateralB=b.offset-ruralCenter(b.progress,r);
      const u=crossing(lateralA,lateralB,-direction*8.2,direction);
      if(u!==undefined){
        const s=at(u),along=direction*(s.progress-r.village);
        if(along<=0&&along>=-4&&isRed(villageSideSignalPhase(s.time,r.id)))
          result.push({kind:'red-light',checkpoint:`${r.id}:side:${direction}`,progress:s.progress,time:s.time,speed:s.speed});
      }
    }
  }
  if((a.height??.65)<3&&(b.height??.65)<3){
    const x=(s:DrivingSample)=>roadCenter(s.progress)+s.offset*Math.hypot(1,roadSlope(s.progress));
    const xa=x(a),xb=x(b);
    for(const c of citiesNear(from-8,to+8))for(const street of cityStreets(c))for(const cross of street.crossings)for(const d of [-1,1] as const){
      if(!cityApproachExists(c,street,cross,d))continue;
      const xAxis=street.axis==='x',line=cross-d*CITY_STOP_LINE;
      const t=crossing(xAxis?xa:a.progress,xAxis?xb:b.progress,line,d);if(t===undefined)continue;
      const across=(xAxis?interpolate(a.progress,b.progress,t):interpolate(xa,xb,t))-street.fixed;
      const lane=across*(xAxis?-d:d);if(lane<0||lane>(xAxis&&street.fixed===c.progress?cityAvenueHalf(c,line):CITY_HALF))continue;
      const s=at(t);if(isRed((signals?.phase(s.time,c.id,street.axis,citySignalOffset(c.id,xAxis?cross:street.fixed,xAxis?street.fixed:cross))??citySignalPhase(s.time,c.id,street.axis,citySignalOffset(c.id,xAxis?cross:street.fixed,xAxis?street.fixed:cross)))))result.push({kind:'red-light',checkpoint:`city:${c.id}:${c.side}:${street.axis}:${street.fixed}:${cross}:${d}`,progress:s.progress,time:s.time,speed:s.speed});
    }
    for(const c of citiesNear(from-8,to+8))for(const w of cityCrosswalks(c))for(const d of [-1,1] as const){
      const t=crossing(a.progress,b.progress,w.progress-d*6.5,d);if(t===undefined)continue;
      const lane=(interpolate(xa,xb,t)-w.x)*d;if(lane<0||lane>CITY_HALF)continue;
      const s=at(t);if(isRed(cityCrossingSignalPhase(s.time,c.id)))result.push({kind:'red-light',checkpoint:`city:walk:${w.id}:${d}`,progress:s.progress,time:s.time,speed:s.speed});
    }
  }
  return result;
}

/** A session-only bounded journal; no monetary penalty until the economy exists. */
export class OffenceLog {
  readonly recent: DrivingOffence[]=[];
  total=0;
  record(events:readonly DrivingOffence[]):void {
    for(const event of events) {
      // Suppress line jitter/repeated detection for a single approach.
      if(this.recent.some(e=>e.checkpoint===event.checkpoint&&event.time-e.time<10))continue;
      this.recent.unshift(event);this.total++;
      if(this.recent.length>MAX_OFFENCES)this.recent.pop();
    }
  }
}
