import { urbanRailLines, urbanPlatformSurfaces, urbanRailBoxes } from './urban-rail.ts';
import { stationRailBoxes } from './station-rail.ts';
import { hotelWalkSurfaces } from './city-interior.ts';
import { city,cityBounds,cityBoxes,cityParking,CITY_PARKING_HEIGHT } from './city.ts';
import { cityStationBoxes, stationDriveRamps, stationFootRamp, stationGarageDecks, stationGuardSurfaces, stationHallRamp, stationLift, stationPlatforms, stationPlatformBands, stationTransferSurfaces, stationTransferRamps, STATION_ESCALATOR_SPEED, CITY_STATION_PLATFORM_HEIGHT, STATION_BRIDGE_HEIGHT, stationSurfaceContains, stationSurfaceHeight, stationUpperLanding, cityStationGarageLevelFloor, type CityStation, type StationSurface } from './city-station.ts';
import type { WalkPose } from './kiosk.ts';
import type { Obstacle } from './walking.ts';
import { WALK_SPEED } from './walking.ts';

export interface StationWalkPose extends WalkPose { y:number }
export interface StationWalkObstacle extends Obstacle { bottom:number;top:number }
export interface StationWalkWorld { station:CityStation; surfaces:StationSurface[]; guards:StationSurface[]; obstacles:StationWalkObstacle[] }
export function stationGroundSurfaces(s:CityStation):StationSurface[] {
  const floor=(left:number,right:number,from:number,to:number):StationSurface=>({left,right,from,to,h0:0,h1:0,axis:'progress',level:0,kind:'hall'});
  // The open entrance and pedestrian ramp are actual holes in ground level.
  const holes=[stationDriveRamps(s)[0],stationFootRamp(s)];
  const base=[floor(s.left,s.right,s.hallFrom,s.hallTo+12),floor(s.left,s.accessLeft,s.accessFrom,s.hallFrom),floor(s.accessRight,s.right+2,s.accessFrom,s.hallFrom),floor(s.right-2,s.right+2,s.hallFrom,s.hallTo+12)];
  const ground:StationSurface[]=[];
  for(const area of base){let parts=[area];for(const h of holes){parts=parts.flatMap(r=>{const a=Math.max(r.left,h.left),b=Math.min(r.right,h.right),f=Math.max(r.from,h.from),t=Math.min(r.to,h.to);if(a>=b||f>=t)return [r];return [floor(r.left,a,r.from,r.to),floor(b,r.right,r.from,r.to),floor(a,b,r.from,f),floor(a,b,t,r.to)].filter(v=>v.left<v.right&&v.from<v.to);});}ground.push(...parts);}
  return ground;
}
export function stationWalkWorld(s:CityStation):StationWalkWorld {
  const c=city(s.cityId,s.side),b=cityBounds(c);
  const floor=(left:number,right:number,from:number,to:number):StationSurface=>({left,right,from,to,h0:0,h1:0,axis:'x',level:0,kind:'hall'});
  // Extend walking across the entire district without covering the garage wells.
  const outskirts=[floor(b.left,s.left,b.from,b.to),floor(s.right+2,b.right,b.from,b.to),floor(s.left,s.right+2,b.from,s.accessFrom),floor(s.left,s.right+2,s.hallTo+12,b.to)];
  const lines=urbanRailLines(c),parking=cityParking(c),H=CITY_PARKING_HEIGHT;
  const parkingWalk:StationSurface[]=[{left:parking.deckLeft,right:parking.deckRight,from:parking.from+.25,to:parking.to-.25,h0:H,h1:H,axis:'x',level:1,kind:'deck'},{left:parking.left,right:parking.deckLeft,from:parking.westRamp-4.2,to:parking.westRamp+4.2,h0:0,h1:H,axis:'x',level:1,kind:'drive'},{left:parking.deckRight,right:parking.right,from:parking.eastRamp-4.2,to:parking.eastRamp+4.2,h0:H,h1:0,axis:'x',level:1,kind:'drive'}];
  return {station:s,guards:stationGuardSurfaces(s),surfaces:[...outskirts,...parkingWalk,...hotelWalkSurfaces(cityBoxes(c)),...lines.flatMap(urbanPlatformSurfaces),...stationGroundSurfaces(s),...stationGarageDecks(s),...stationDriveRamps(s),stationFootRamp(s),stationHallRamp(s),...stationPlatforms(s),stationUpperLanding(s),...stationTransferSurfaces(s)],obstacles:[...cityBoxes(c),...urbanRailBoxes(c,'tram'),...urbanRailBoxes(c,'metro'),...cityStationBoxes(c),...stationRailBoxes(s.cityId)].filter(b=>b.solid).map(b=>({...b,bottom:b.y-b.height/2,top:b.y+b.height/2}))};
}
function clear(world:StationWalkWorld,p:StationWalkPose,extra:readonly StationWalkObstacle[]):boolean {
  if(world.guards.some(g=>{if(!stationSurfaceContains(g,p.x,p.progress,.27))return false;const h=stationSurfaceHeight(g,p.x,p.progress);return h>p.y+.04&&h-.9<p.y+1.78;}))return false;
  // Body volume; roof and floor on another storey must not block walking.
  return ![...world.obstacles,...extra].some(b=>{if(b.top<=p.y+.04||b.bottom>=p.y+1.78||Math.abs(b.x-p.x)>b.width/2+b.length/2+.5||Math.abs(b.progress-p.progress)>b.width/2+b.length/2+.5)return false;const dx=p.x-b.x,dz=b.progress-p.progress,c=Math.cos(b.yaw),s=Math.sin(b.yaw);return Math.abs(c*dx-s*dz)<b.width/2+.28&&Math.abs(s*dx+c*dz)<b.length/2+.28;});
}
export function stationWalkAt(world:StationWalkWorld,p:StationWalkPose,extra:readonly StationWalkObstacle[]=[],maxStep=.24):StationWalkPose|undefined {
  const floors=world.surfaces.filter(s=>stationSurfaceContains(s,p.x,p.progress,1e-5)).map(s=>stationSurfaceHeight(s,p.x,p.progress)).filter(y=>Math.abs(y-p.y)<=maxStep).sort((a,b)=>Math.abs(a-p.y)-Math.abs(b-p.y));
  for(const y of floors){const next={...p,y};if(!clear(world,next,extra))continue;
    // Head clearance against the underside of an overlapping deck or ramp.
    if(world.surfaces.some(s=>s.kind!=='hall'&&stationSurfaceContains(s,p.x,p.progress)&&stationSurfaceHeight(s,p.x,p.progress)>y+.06&&stationSurfaceHeight(s,p.x,p.progress)<y+2.06))continue;
    return next;
  }
}
export function moveStationWalk(world:StationWalkWorld,p:StationWalkPose,forward:number,side:number,dt:number,extra:readonly StationWalkObstacle[]=[]):StationWalkPose {
  const scale=WALK_SPEED*Math.max(0,Math.min(.1,dt))/Math.max(1,Math.hypot(forward,side));
  const dx=(-Math.sin(p.yaw)*forward+Math.cos(p.yaw)*side)*scale,dp=(Math.cos(p.yaw)*forward+Math.sin(p.yaw)*side)*scale;
  // Attempt the full vector first so crossing a surface seam works in either direction.
  const moved=stationWalkAt(world,{...p,x:p.x+dx,progress:p.progress+dp},extra)??stationWalkAt(world,{...p,x:p.x+dx},extra)??stationWalkAt(world,{...p,progress:p.progress+dp},extra)??p;
  // Paired escalator lanes: lower-progress side goes up, the other goes down.
  if(moved.y>CITY_STATION_PLATFORM_HEIGHT+.04&&moved.y<STATION_BRIDGE_HEIGHT-.04){
    const ramp=stationTransferRamps(world.station).find(r=>stationSurfaceContains(r,moved.x,moved.progress)&&Math.abs(stationSurfaceHeight(r,moved.x,moved.progress)-moved.y)<.04);
    if(ramp){
      const direction=moved.progress<(ramp.from+ramp.to)/2?-1:1;
      return stationWalkAt(world,{...moved,x:moved.x+direction*STATION_ESCALATOR_SPEED*Math.max(0,Math.min(.1,dt))},extra)??moved;
    }
  }
  return moved;
}
export function stationExitPoint(world:StationWalkWorld,car:StationWalkObstacle,floor:number):StationWalkPose|undefined {
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
  for(const [u,v] of [[-car.width/2-.55,0],[car.width/2+.55,0],[0,car.length/2+.55],[0,-car.length/2-.55]]){
    const p={x:car.x+c*u+s*v,progress:car.progress+s*u-c*v,y:floor,yaw:car.yaw,pitch:0};const hit=stationWalkAt(world,p,[car],.18);if(hit)return hit;
  }
}
export function nearStationLift(world:StationWalkWorld,p:StationWalkPose):boolean {const l=stationLift(world.station);return Math.hypot(p.x-l.x,p.progress-l.progress)<2.1&&Math.abs(p.y/3.8-Math.round(p.y/3.8))<.04&&p.y<=.04;}
export function useStationLift(world:StationWalkWorld,p:StationWalkPose,level:number,extra:readonly StationWalkObstacle[]=[]):StationWalkPose|undefined {
  if(!nearStationLift(world,p)||!Number.isInteger(level)||level<0||level>5)return;
  const l=stationLift(world.station);return stationWalkAt(world,{...p,...l,y:cityStationGarageLevelFloor(level)},extra,.05);
}
export function stationWalkLabel(p:StationWalkPose,s?:CityStation):string {const band=s&&stationPlatformBands(s).find(b=>p.progress>=b.from&&p.progress<=b.to);return p.y>STATION_BRIDGE_HEIGHT-.4?'Transfer bridge':p.y>8.3?'Escalators':p.y>6?(band?'Gleis '+band.tracks.join(' / '):'Platform access'):p.y<-.3?`Underground · B${Math.max(1,Math.min(5,Math.round(-p.y/3.8)))}`:'Station hall';}

export function stationWalkSegment(world:StationWalkWorld,a:StationWalkPose,b:StationWalkPose,extra:readonly StationWalkObstacle[]=[]):boolean {
  if(Math.abs(a.y-b.y)>.2)return false;
  const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.progress-b.progress)/.12));
  let pose=a;for(let i=1;i<=n;i++){const f=i/n;const next=stationWalkAt(world,{...pose,x:a.x+(b.x-a.x)*f,progress:a.progress+(b.progress-a.progress)*f},extra);if(!next)return false;pose=next;}return Math.abs(pose.y-b.y)<.2;
}
