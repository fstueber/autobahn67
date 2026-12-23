import { stationHubBoxes } from './station-hub.ts';
import type { RuralBox } from './rural-road.ts';
import { city, cityAt, cityBounds, citiesNear, cityRegionName, type City } from './city.ts';

export const CITY_STATION_PLATFORM_HEIGHT = 8;
export const STATION_BRIDGE_HEIGHT = 12.4;
export const STATION_ESCALATOR_SPEED=.45;
export const STATION_ESCALATOR_RUN=12;
export const STATION_CANOPY_HEIGHT = 16.6;
export const CITY_STATION_GARAGE_LEVELS = 5;
export const CITY_STATION_STOREY = 3.8;
export const CITY_STATION_TRACK_OFFSETS = [-24.5,-17.5,-10.5,-3.5,3.5,10.5] as const;


export interface CityStation {
  cityId:number;
  side:-1|1;
  name:string;
  left:number;
  right:number;
  hallFrom:number;
  hallTo:number;
  trackProgress:number;
  platformFrom:number;
  platformTo:number;
  trackLeft:number;
  trackRight:number;
  accessLeft:number;
  accessRight:number;
  accessFrom:number;
  accessTo:number;
  garageLeft:number;
  garageRight:number;
  garageFrom:number;
  garageTo:number;
  footRampLeft:number;
  footRampRight:number;
  footRampFrom:number;
  footRampTo:number;
}
export interface CityTrainPose { id:string; cityId:number; direction:1|-1; x:number; progress:number; y:number; yaw:number; length:number; track:number; doors:number; type:CityTrainType; stoppedAt?:-1|1; }

export function cityStation(c:City):CityStation {
  const inner = c.columns[2];
  const outer = c.columns[3];
  const left = Math.min(inner,outer)+7, right=Math.max(inner,outer)-7;
  const trackProgress = c.progress-84;
  const hallFrom = trackProgress+16, hallTo = trackProgress+62;
  const garageLeft = left+7, garageRight=right-7;
  const garageFrom = hallFrom+6, garageTo = hallTo+28;
  const accessLeft = (left+right)/2-4.4, accessRight = (left+right)/2+4.4;
  return {
    cityId:c.id,side:c.side,name:cityRegionName(c.id,c.side)+' Hbf',left,right,hallFrom,hallTo,trackProgress,
    platformFrom:trackProgress-27,platformTo:trackProgress+14,trackLeft:left-18,trackRight:right+18,
    accessLeft,accessRight,accessFrom:c.rows[0]+5,accessTo:garageFrom,
    garageLeft,garageRight,garageFrom,garageTo,
    footRampLeft:garageLeft+13,footRampRight:garageLeft+17.5,footRampFrom:garageFrom+6,footRampTo:hallTo-3
  };
}
export function stationTrackProgresses(s:CityStation):number[]{ return [...CITY_STATION_TRACK_OFFSETS].map(d=>s.trackProgress+d); }
export interface StationPlatformBand {name:string;from:number;to:number;tracks:readonly number[]}
export function stationPlatformBands(s:CityStation):StationPlatformBand[]{
  const tracks=stationTrackProgresses(s);
  return [
    {name:'Main platform',from:tracks[5]+2.4,to:s.hallFrom+1.2,tracks:[6]},
    ...[4,2,0].map(i=>({name:`Gleis ${i+1} / ${i+2}`,from:tracks[i]+2.1,to:tracks[i+1]-2.1,tracks:[i+1,i+2]}))
  ];
}
export function cityStationPair(id:number){return {west:cityStation(city(id,-1)),east:cityStation(city(id,1))};}
export function cityStationsNear(from:number,to:number):CityStation[] {
  if(!Number.isFinite(from)||!Number.isFinite(to)||from>to)return [];
  const seen=new Set<string>();
  return citiesNear(from-160,to+160).map(cityStation).filter(s=>{const key=`${s.cityId}:${s.side}`;if(seen.has(key))return false;seen.add(key);return s.platformTo>=from-60&&s.platformFrom<=to+60||s.accessTo>=from-80&&s.accessFrom<=to+80;});
}
export function cityStationAt(progress:number,x:number,margin=0):CityStation|undefined {
  const c=cityAt(progress,x,margin); if(!c) return;
  const s=cityStation(c); const b=cityBounds(c);
  if(x>=s.left-margin&&x<=s.right+margin&&progress>=s.platformFrom-margin&&progress<=s.hallTo+margin&&x>=b.left-margin&&x<=b.right+margin)return s;
}
export function cityStationGarageLevelFloor(level:number){return -level*CITY_STATION_STOREY;}
/** Shared walkable/driveable surfaces; progress is the longitudinal world coordinate. */
export interface StationSurface {left:number;right:number;from:number;to:number;h0:number;h1:number;axis:'x'|'progress';level:number;kind:'deck'|'drive'|'foot'|'hall'|'platform'}
const surface=(left:number,right:number,from:number,to:number,h0:number,h1:number,level:number,kind:StationSurface['kind'],axis:StationSurface['axis']='progress'):StationSurface=>({left,right,from,to,h0,h1,level,kind,axis});
export function stationSurfaceHeight(s:StationSurface,x:number,p:number){const t=s.axis==='x'?(x-s.left)/(s.right-s.left):(p-s.from)/(s.to-s.from);return s.h0+(s.h1-s.h0)*Math.max(0,Math.min(1,t));}
export function stationSurfaceContains(s:StationSurface,x:number,p:number,margin=0){return x>=s.left-margin&&x<=s.right+margin&&p>=s.from-margin&&p<=s.to+margin;}
export function stationDriveRamps(s:CityStation):StationSurface[]{
  const result=[surface(s.accessLeft,s.accessRight,s.accessFrom,s.accessTo,0,-3.8,1,'drive')];
  for(let l=1;l<5;l++){
    const odd=l%2===1, x=odd?s.garageRight-8:s.garageLeft;
    const a=cityStationGarageLevelFloor(l),b=cityStationGarageLevelFloor(l+1);
    result.push(surface(x,x+8,s.garageFrom+8,s.garageTo-8,odd?a:b,odd?b:a,l+1,'drive'));
  }return result;
}
export function stationGarageDecks(s:CityStation):StationSurface[]{
  const out:StationSurface[]=[];
  for(let l=1;l<=5;l++){
    const h=cityStationGarageLevelFloor(l),add=(a:number,b:number,f:number,t:number)=>out.push(surface(a,b,f,t,h,h,l,'deck'));
    add(s.garageLeft+8,s.garageRight-8,s.garageFrom,s.garageTo);
    for(const odd of [false,true]){
      const x=odd?s.garageRight-8:s.garageLeft;
      const connected=[l-1,l].some(k=>k>=1&&k<5&&(k%2===1)===odd);
      if(!connected)add(x,x+8,s.garageFrom,s.garageTo);
      else {add(x,x+8,s.garageFrom,s.garageFrom+8);add(x,x+8,s.garageTo-8,s.garageTo);}
    }
  }return out;
}
export function stationFootRamp(s:CityStation){return surface(s.footRampLeft,s.footRampRight,s.footRampFrom,s.footRampTo,-3.8,0,1,'foot');}
export function stationHallRamp(s:CityStation){return surface(s.left+9,s.right-9,s.hallFrom+4,s.hallFrom+11,0,CITY_STATION_PLATFORM_HEIGHT,0,'foot','x');}
export function stationPlatform(s:CityStation){const outer=stationPlatformBands(s)[0];return surface(s.left,s.right,outer.from,outer.to,CITY_STATION_PLATFORM_HEIGHT,CITY_STATION_PLATFORM_HEIGHT,0,'platform');}
/** All four platforms and a grade-separated transfer route. */
export function stationPlatforms(s:CityStation):StationSurface[]{
  return stationPlatformBands(s).map(b=>surface(s.left,s.right,b.from,b.to,CITY_STATION_PLATFORM_HEIGHT,CITY_STATION_PLATFORM_HEIGHT,0,'platform'));
}
export function stationTransferBridge(s:CityStation){
  const bands=stationPlatformBands(s);
  return surface(s.left+5,s.left+9,(bands.at(-1)!.from+bands.at(-1)!.to)/2-.95,(bands[0].from+bands[0].to)/2+.95,STATION_BRIDGE_HEIGHT,STATION_BRIDGE_HEIGHT,0,'platform');
}
export function stationTransferRamps(s:CityStation):StationSurface[]{
  return stationPlatformBands(s).map(b=>{
    const p=(b.from+b.to)/2;
    return surface(s.left+9,s.left+9+STATION_ESCALATOR_RUN,p-.95,p+.95,STATION_BRIDGE_HEIGHT,CITY_STATION_PLATFORM_HEIGHT,0,'foot','x');
  });
}
export function stationTransferSurfaces(s:CityStation):StationSurface[]{
  return [stationTransferBridge(s),...stationTransferRamps(s)];
}
export function stationUpperLanding(s:CityStation){return surface(s.right-9,s.right-3,s.hallFrom,s.hallFrom+11,CITY_STATION_PLATFORM_HEIGHT,CITY_STATION_PLATFORM_HEIGHT,0,'platform');}
export function stationLift(s:CityStation){return {x:s.garageLeft+25,progress:s.hallTo-4};}
export function stationGarageHoles(from:number,to:number){return cityStationsNear(from,to).flatMap(s=>[stationDriveRamps(s)[0],stationFootRamp(s)].map(({left,right,from,to})=>({left,right,from,to})));}
export function cityStationGarageAt(progress:number,x:number,y:number){
  const c=cityAt(progress,x,2);if(!c)return;const s=cityStation(c);
  if(x<s.garageLeft-.1||x>s.garageRight+.1||progress<s.accessFrom-.1||progress>s.garageTo+.1)return;
  const hit=[...stationGarageDecks(s),...stationDriveRamps(s),stationFootRamp(s)].filter(v=>stationSurfaceContains(v,x,progress,.04)).map(v=>({level:v.level,floor:stationSurfaceHeight(v,x,progress),ramp:v.kind!=='deck',foot:v.kind==='foot'})).filter(v=>y>=v.floor-.35&&y<=v.floor+2.35).sort((a,b)=>Math.abs(y-.65-a.floor)-Math.abs(y-.65-b.floor)||Number(a.ramp)-Number(b.ramp))[0];
  return hit?{station:s,...hit}:undefined;
}
export function stationRecovery(p:number,x:number){const c=cityAt(p,x,3);if(!c)return false;const s=cityStation(c);return stationSurfaceContains(stationDriveRamps(s)[0],x,p,2)||x>=s.garageLeft-2&&x<=s.garageRight+2&&p>=s.garageFrom-2&&p<=s.garageTo+2;}
export function cityStationBoxes(c:City):RuralBox[] {
  const s=cityStation(c),out:RuralBox[]=[];const m=(s.left+s.right)/2, w=s.right-s.left, hp=(s.hallFrom+s.hallTo)/2;
  const add=(id:string,x:number,progress:number,y:number,width:number,height:number,length:number,color:number,solid=true)=>out.push({id:`station:${c.id}:${c.side}:${id}:${out.length}`,x,progress,y,width,height,length,color,solid,yaw:0});
  const wall=0xb9c2c8,steel=0x536875;
  // Hollow station hall with open entrances and a high, unobstructed roof.
  add('roof',m,hp,12,w+.8,.55,s.hallTo-s.hallFrom+.8,steel);
  for(const x of [s.left+.2,s.right-.2]){add('side-wall',x,hp,1.4,.4,2.8,s.hallTo-s.hallFrom,wall);add('side-upper',x,hp,10.7,.4,2,s.hallTo-s.hallFrom,steel);}
  for(const x of [s.left+.2,s.right-.2]){add('side-glazing',x,hp,6.6,.12,7.6,s.hallTo-s.hallFrom,0x88bbd1,false);for(let p=s.hallFrom+4;p<s.hallTo;p+=6)add('window-mullion',x,p,6.6,.3,7.6,.2,steel);}
  for(const p of [s.hallFrom,s.hallTo]){add('clerestory',m,p,10.5,w,2,.12,0x88bbd1,false);for(let x=s.left+5;x<s.right-4;x+=12)add('roof-beam',x,p,11.6,.25,.5,1.8,steel,false);}
  for(const p of [s.hallFrom,s.hallTo])for(const x of [s.left+6,s.right-6])add('facade-column',x,p,5.9,1,11.8,1,steel);
  // Cover the complete train shed, with supports only in platform interiors.
  const roofFrom=s.platformFrom-1,roofTo=s.hallFrom+1;
  const roofLength=roofTo-roofFrom;
  // Alternating translucent skylights and light steel roof panels span the train shed.
  for(let i=0;i<5;i++){
    const a=roofFrom+i*roofLength/5,b=roofFrom+(i+1)*roofLength/5;
    add(i%2?'canopy-skylight':'main-canopy',m,(a+b)/2,STATION_CANOPY_HEIGHT,w+8,.45,b-a,i%2?0x88bbd1:wall,i%2===0);
    if(i>0)add('canopy-truss',m,a,STATION_CANOPY_HEIGHT-.45,w+7,.45,.6,steel,false);
  }
  for(let x=s.left+5;x<s.right-4;x+=12)add('canopy-stringer',x,(roofFrom+roofTo)/2,STATION_CANOPY_HEIGHT-.36,.28,.35,roofLength,steel,false);
  for(const band of stationPlatformBands(s)){
    const p=(band.from+band.to)/2;
    for(const edge of [band.from+.2,band.to-.2])add('platform-edge',m,edge,CITY_STATION_PLATFORM_HEIGHT+.015,w,.03,.16,0xe6c86b,false);
    for(const x of [s.left+2,s.right-2])add('platform-column',x,p,(STATION_CANOPY_HEIGHT+8)/2,.55,STATION_CANOPY_HEIGHT-8,.55,steel);
    for(let x=s.left+5;x<s.right-4;x+=12)add('platform-light',x,p,STATION_CANOPY_HEIGHT-.35,3,.12,.25,0xe7f9ff,false);
  }
  // Retaining shell, with a full-width car entrance opening on B1.
  for(const x of [s.garageLeft-.18,s.garageRight+.18])add('garage-wall',x,(s.garageFrom+s.garageTo)/2,-9.6,.36,19.5,s.garageTo-s.garageFrom,wall);
  add('garage-back',m,s.garageTo+.18,-9.6,s.garageRight-s.garageLeft,19.5,.36,wall);
  add('garage-front-low',m,s.garageFrom-.18,-11.4,s.garageRight-s.garageLeft,15.2,.36,wall);
  for(const [a,b] of [[s.garageLeft,s.accessLeft],[s.accessRight,s.garageRight]])add('garage-front-b1',(a+b)/2,s.garageFrom-.18,-1.9,b-a,3.8,.36,wall);
  for(const x of [s.accessLeft-.16,s.accessRight+.16])add('entry-wall',x,(s.accessFrom+s.accessTo)/2,-1.8,.32,4,s.accessTo-s.accessFrom,wall);
  // Side kerbs at the entrance rise above the surrounding pavement.
  for(const x of [s.accessLeft-.16,s.accessRight+.16])add('entry-kerb',x,(s.accessFrom+s.accessTo)/2,.3,.32,.6,s.accessTo-s.accessFrom,steel);
  // Guard the foot ramp opening, without blocking either end.
  for(const x of [s.footRampLeft-.1,s.footRampRight+.1])add('foot-guard',x,(s.footRampFrom+s.footRampTo)/2,.5,.2,1,s.footRampTo-s.footRampFrom,steel);
  for(let l=1;l<=5;l++){
    const h=cityStationGarageLevelFloor(l),color=[0x287fbb,0x399d67,0xd8a52a,0xd56a38,0x9265bb][l-1];
    const lift=stationLift(s);add('lift-panel',lift.x,lift.progress+1.1,h+1.2,2,2.4,.16,color);
    for(const x of [s.garageLeft+20,s.garageRight-20])for(const p of [s.garageFrom+12,s.garageTo-12])add('garage-column',x,p,h+1.76,.55,3.52,.55,wall);
    for(let x=s.garageLeft+20;x<s.garageRight-10;x+=12)add('garage-light',x,s.garageTo-7,h+3.45,3,.12,.3,0xe7f9ff,false);
    for(const p of [s.garageFrom+5,s.garageTo-5])for(let x=s.garageLeft+18;x<s.garageRight-11;x+=3.1){if(Math.abs(x-lift.x)<4)continue;add('bay-mark',x,p,h+.012,.07,.024,5.2,0xf5f2e7,false);}
  }
  // Ticket desks, waiting benches and information pillars in the ground hall.
  for(const x of [m-18,m+18]){add('ticket-counter',x,s.hallTo-8,.65,6,1.3,1.4,0x456779);add('ticket-screen',x,s.hallTo-8,1.5,2,.4,.3,0x9fe0f0,false);}
  for(const x of [m,m+26])for(const p of [s.hallTo-15,(stationPlatform(s).from+stationPlatform(s).to)/2]){
    const h=p<s.hallFrom?CITY_STATION_PLATFORM_HEIGHT:0;add('bench',x,p,h+.5,4,.9,.8,0x8e6949);}
  const lift=stationLift(s);add('lift-panel',lift.x,lift.progress+1.1,1.2,2,2.4,.16,0x456779);
  // Platform edge barrier keeps walking passengers away from the track.
  // The walking surface ends at the platform edge; no barrier in the track bed.
  return [...out,...stationHubBoxes(s)];
}
export function stationSurfaceMesh(s:StationSurface,origin:number,depth=.28){
  const vertices:number[]=[];
  for(const x of [s.left,s.right])for(const [p,bottom] of [[s.to,0],[s.from,0],[s.to,1],[s.from,1]])vertices.push(x,stationSurfaceHeight(s,x,p)-bottom*depth,origin-p);
  return {vertices:new Float32Array(vertices),indices:new Uint32Array([0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5,0,2,1,1,2,3,4,5,6,5,7,6])};
}
export function cityStationGarageSurfaces(c:City,origin:number){const s=cityStation(c);return [...stationGarageDecks(s),...stationDriveRamps(s),stationFootRamp(s),stationHallRamp(s),...stationPlatforms(s),stationUpperLanding(s),...stationTransferSurfaces(s)].map(v=>stationSurfaceMesh(v,origin));}
export function stationGuardSurfaces(s:CityStation){
  const out:StationSurface[]=[];
  // Inner retaining edges of ramp wells, except the open connection pads.
  for(const r of stationDriveRamps(s).slice(1)){
    const x=r.left===s.garageLeft?r.right:r.left;
    out.push({...r,left:x-.12,right:x+.12,h0:r.h0+.9,h1:r.h1+.9});
    for(const level of [r.level-1,r.level]){const h=cityStationGarageLevelFloor(level)+.9;out.push({...r,left:x-.12,right:x+.12,h0:h,h1:h});}
  }
  const hall=stationHallRamp(s);
  for(const p of [hall.from,hall.to]){
    const end=p===hall.from?hall.right-4:hall.right;
    const begin=hall.left+3;
    out.push({...hall,left:begin,right:end,from:p-.1,to:p+.1,h0:stationSurfaceHeight(hall,begin,p)+.9,h1:stationSurfaceHeight(hall,end,p)+.9});
  }
  const bridge=stationTransferBridge(s),ramps=stationTransferRamps(s);
  // West edge and both ends of the bridge; east edge has four ramp openings.
  out.push({...bridge,right:bridge.left+.12,h0:bridge.h0+.9,h1:bridge.h1+.9});
  for(const p of [bridge.from,bridge.to])out.push({...bridge,from:p-.06,to:p+.06,h0:bridge.h0+.9,h1:bridge.h1+.9});
  const sorted=[...ramps].sort((a,b)=>a.from-b.from);
  for(let i=0;i<sorted.length-1;i++)out.push({...bridge,left:bridge.right-.06,right:bridge.right+.06,from:sorted[i].to,to:sorted[i+1].from,h0:bridge.h0+.9,h1:bridge.h1+.9});
  for(const r of ramps)for(const p of [r.from,r.to])out.push({...r,from:p-.06,to:p+.06,h0:r.h0+.9,h1:r.h1+.9});
  return out;
}
export function cityStationGarageRails(c:City,origin:number){return stationGuardSurfaces(cityStation(c)).map(r=>stationSurfaceMesh(r,origin,.9));}
export function cityStationSigns(c:City){
  const s=cityStation(c);
  return [{x:(s.accessLeft+s.accessRight)/2,progress:s.accessTo-2,name:s.name},{x:s.left+11,progress:s.trackProgress,name:c.side===1?'Oststadt':'Weststadt'}];
}

export const CITY_TRAIN_LENGTH = 78;
export const CITY_TRAIN_DWELL = 18, CITY_TRAIN_TRAVEL = 42;
const DWELL = CITY_TRAIN_DWELL, TRAVEL = CITY_TRAIN_TRAVEL;
export type CityTrainType = 'Regional'|'InterCity'|'CityExpress';
const TRAIN_TYPES:CityTrainType[]=['Regional','InterCity','CityExpress'];
export function trainDoorOpening(elapsed:number):number {return Math.max(0,Math.min(1,(elapsed-.5)/1.2,(DWELL-.5-elapsed)/1.2));}
export const CITY_TRAIN_SERVICES = Array.from({length:CITY_STATION_TRACK_OFFSETS.length},(_,i)=>({seed:i*25,track:i+1,phase:i*20,type:TRAIN_TYPES[i%3],length:[78,94,86][i%3]}));
function trainService(seed:number){return CITY_TRAIN_SERVICES.find(s=>s.seed===seed)??CITY_TRAIN_SERVICES[0];}
function trainPhaseAtStation(phase:number, side:-1|1){ const cycle=2*(DWELL+TRAVEL); return side===-1? ((cycle-phase)%cycle+cycle)%cycle : ((DWELL+TRAVEL-phase)%cycle+cycle)%cycle; }
export function cityTrainPose(cityId:number,time:number,seed=0):CityTrainPose {
  const {west,east}=cityStationPair(cityId),service=trainService(seed),cycle=2*(DWELL+TRAVEL),t=((time+service.phase)%cycle+cycle)%cycle;
  let x:number,direction:1|-1,yaw:number;
  if(t<DWELL){x=(west.left+west.right)/2;direction=1;yaw=-Math.PI/2;}
  else if(t<DWELL+TRAVEL){const a=(west.left+west.right)/2,b=(east.left+east.right)/2,u=(t-DWELL)/TRAVEL;x=a+(b-a)*u*u*(3-2*u);direction=1;yaw=-Math.PI/2;}
  else if(t<2*DWELL+TRAVEL){x=(east.left+east.right)/2;direction=-1;yaw=Math.PI/2;}
  else {const a=(east.left+east.right)/2,b=(west.left+west.right)/2,u=(t-2*DWELL-TRAVEL)/TRAVEL;x=a+(b-a)*u*u*(3-2*u);direction=-1;yaw=Math.PI/2;}
  return {id:`city-train:${cityId}:${service.seed}`,cityId,direction,x,progress:west.trackProgress+CITY_STATION_TRACK_OFFSETS[service.track-1],y:CITY_STATION_PLATFORM_HEIGHT+1.3,yaw,length:service.length,track:service.track,type:service.type,doors:trainDoorOpening(t<DWELL?t:t>=DWELL+TRAVEL&&t<2*DWELL+TRAVEL?t-DWELL-TRAVEL:-1),stoppedAt:t<DWELL?-1:t>=DWELL+TRAVEL&&t<2*DWELL+TRAVEL?1:undefined};
}
export function cityTrainsNear(from:number,to:number,time:number):CityTrainPose[] {
  const ids=new Set<number>(); for(const station of cityStationsNear(from-200,to+200)) ids.add(station.cityId);
  return [...ids].flatMap(id=>CITY_TRAIN_SERVICES.map(s=>cityTrainPose(id,time,s.seed))).filter(t=>t.progress>=from-50&&t.progress<=to+50);
}

/** Continuous local schedule phase: 0 is arrival, DWELL is departure. */
export function stationTrainPhase(s:CityStation,time:number,track:number):{untilArrival:number;untilDeparture:number;sinceDeparture:number;stopped:boolean}{
  const service=CITY_TRAIN_SERVICES[track-1];
  if(!service)throw new RangeError('Unknown station track');
  const cycle=2*(DWELL+TRAVEL),t=((time-trainPhaseAtStation(service.phase,s.side))%cycle+cycle)%cycle;
  return {untilArrival:t<DWELL?0:cycle-t,untilDeparture:t<DWELL?DWELL-t:0,sinceDeparture:Math.max(0,t-DWELL),stopped:t<DWELL};
}
/** Estimate from the same clock that drives the visible trains. */
export function stationTrainArrivals(s:CityStation,time:number):{seconds:number;track:number;destination:string;type:CityTrainType;departure:number;doors:number}[]{
  const destination=s.side===-1?'Oststadt':'Weststadt';
  return CITY_TRAIN_SERVICES.map(service=>{const phase=stationTrainPhase(s,time,service.track);return {seconds:Math.ceil(phase.untilArrival),track:service.track,destination,type:service.type,departure:Math.ceil(phase.stopped?phase.untilDeparture:phase.untilArrival+DWELL),doors:phase.stopped?trainDoorOpening(DWELL-phase.untilDeparture):0};}).sort((a,b)=>a.seconds-b.seconds||a.track-b.track);
}
