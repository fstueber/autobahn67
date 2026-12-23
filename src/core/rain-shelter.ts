import { cityBoxes,citiesNear, cityFlyover, cityFlyoverHeight, cityParking, CITY_PARKING_HEIGHT, CITY_FLYOVER_HALF } from './city.ts';
import { cityStation, STATION_CANOPY_HEIGHT } from './city-station.ts';
import { garageExitRoofs } from './garage-exit.ts';
import { roadX } from './guardrails.ts';
import { TUNNEL_LEFT, TUNNEL_RIGHT, TUNNEL_ROOF, TUNNEL_WALL, tunnelsNear } from './tunnel.ts';
import { garagePoint, garagesNear, GARAGE_ENTRY, GARAGE_END, GARAGE_HALF } from './garage.ts';
import { BRIDGE_HALF, BRIDGE_HEIGHT, interchanges } from './interchange.ts';
import { kioskRoof } from './kiosk.ts';
import { serviceAreaIds, serviceAreaRoofs } from './service-area.ts';
import {networkBuildings,travelRegion} from './travel-network.ts';

/** Roof volumes in global coordinates, independent of the floating origin. */
export interface RainShelter {
  x: number; progress: number; cos: number; sin: number;
  halfWidth: number; halfLength: number; top: number;
}
export interface RainPoint { x: number; y: number; progress: number }

/** The camera-relative rain volume extends less than 40 m in any direction. */
export function rainSheltersNear(progress: number,x?:number): RainShelter[] {
  const roofs=serviceAreaIds(progress - 60, progress + 60).flatMap(id => [...serviceAreaRoofs(id), kioskRoof(id)].map(roof => ({
    x: roof.x, progress: roof.progress, cos: Math.cos(roof.yaw), sin: Math.sin(roof.yaw),
    halfWidth: roof.width / 2, halfLength: roof.length / 2, top: roof.y + roof.height / 2,
  })));
  for(const j of interchanges(progress-60,progress+60))if(Math.abs(j.progress-progress)<=60){
    // The full-height span covers both motorway carriageways. Rain on the deck
    // is unaffected because its camera is above the roof volume.
    roofs.push({x:(j.highWest+j.highEast)/2,progress:j.progress,cos:1,sin:0,halfWidth:(j.highEast-j.highWest)/2,halfLength:BRIDGE_HALF,top:BRIDGE_HEIGHT});
  }
  for(const g of garagesNear(progress-60,progress+60)){
    const p=garagePoint(g,(GARAGE_ENTRY+GARAGE_END)/2,0);
    roofs.push({x:p.x,progress:p.progress,cos:1,sin:0,halfWidth:(GARAGE_END-GARAGE_ENTRY)/2,halfLength:GARAGE_HALF,top:0});
  }
  for(const t of tunnelsNear(progress-60,progress+60)) {
    // Short, conservative roof slabs follow motorway curvature. The same
    // lateral bounds and roof elevation are used by the physical tunnel.
    for(let a=Math.max(t.start,Math.floor((progress-60)/4)*4);a<Math.min(t.end,progress+60);a+=4){
      const b=Math.min(a+4,t.end), left=Math.min(roadX(a,TUNNEL_LEFT-TUNNEL_WALL),roadX(b,TUNNEL_LEFT-TUNNEL_WALL));
      const right=Math.max(roadX(a,TUNNEL_RIGHT+TUNNEL_WALL),roadX(b,TUNNEL_RIGHT+TUNNEL_WALL));
      roofs.push({x:(left+right)/2,progress:(a+b)/2,cos:1,sin:0,halfWidth:(right-left)/2,halfLength:(b-a)/2,top:TUNNEL_ROOF});
    }
  }
  for(const c of citiesNear(progress-60,progress+60)){
    const b=cityFlyover(c);if(Math.abs(b.progress-progress)<=60)for(let x=b.left;x<b.right;x+=8){const q=Math.min(x+8,b.right),top=Math.min(cityFlyoverHeight(c,x),cityFlyoverHeight(c,q));if(top>2)roofs.push({x:(x+q)/2,progress:b.progress,cos:1,sin:0,halfWidth:(q-x)/2,halfLength:CITY_FLYOVER_HALF,top});}
    const p=cityParking(c);roofs.push({x:(p.deckLeft+p.deckRight)/2,progress:(p.from+p.to)/2,cos:1,sin:0,halfWidth:(p.deckRight-p.deckLeft)/2,halfLength:(p.to-p.from)/2,top:CITY_PARKING_HEIGHT});
    const s=cityStation(c);roofs.push({x:(s.left+s.right)/2,progress:(s.hallFrom+s.hallTo)/2,cos:1,sin:0,halfWidth:(s.right-s.left)/2,halfLength:(s.hallTo-s.hallFrom)/2,top:12.275});
    roofs.push({x:(s.left+s.right)/2,progress:(s.platformFrom-1+s.hallFrom+1)/2,cos:1,sin:0,halfWidth:(s.right-s.left+8)/2,halfLength:(s.hallFrom-s.platformFrom+2)/2,top:STATION_CANOPY_HEIGHT+.225});
    roofs.push({x:(s.garageLeft+s.garageRight)/2,progress:(s.garageFrom+s.garageTo)/2,cos:1,sin:0,halfWidth:(s.garageRight-s.garageLeft)/2,halfLength:(s.garageTo-s.garageFrom)/2,top:0});
  }
  if(x!==undefined){
    const buildings=[...citiesNear(progress-50,progress+50).flatMap(cityBoxes).filter(b=>/:(mall|hotel):.*:upper$/.test(b.id)),...networkBuildings(travelRegion(progress)).filter(b=>b.id.includes('-terminal-roof'))];
    for(const b of buildings)if(Math.abs(b.x-x)<b.width/2+45&&Math.abs(b.progress-progress)<b.length/2+45)roofs.push({x:b.x,progress:b.progress,cos:1,sin:0,halfWidth:b.width/2,halfLength:b.length/2,top:b.y-b.height/2});
  }
  roofs.push(...garageExitRoofs(progress-40,progress+40));
  return roofs;
}

/** Does any part of a streak intersect the vertical volume below a roof?
 * Clip the segment against the two rotated horizontal slabs, then test height.
 * A streak crossing the edge is omitted entirely (sub-metre approximation). */
export function roofBlocksStreak(roof: RainShelter, a: RainPoint, b: RainPoint): boolean {
  if(Math.min(a.y,b.y)>roof.top)return false;
  const ax = a.x - roof.x, az = roof.progress - a.progress;
  const bx = b.x - roof.x, bz = roof.progress - b.progress;
  const u = roof.cos * ax - roof.sin * az;
  const v = roof.sin * ax + roof.cos * az;
  const du = roof.cos * (bx - ax) - roof.sin * (bz - az);
  const dv = roof.sin * (bx - ax) + roof.cos * (bz - az);
  let enter = 0, exit = 1;
  if (Math.abs(du) < 1e-9) {
    if (Math.abs(u) > roof.halfWidth) return false;
  } else {
    const t1 = (-roof.halfWidth - u) / du, t2 = (roof.halfWidth - u) / du;
    enter = Math.max(enter, Math.min(t1, t2)); exit = Math.min(exit, Math.max(t1, t2));
  }
  if (Math.abs(dv) < 1e-9) {
    if (Math.abs(v) > roof.halfLength) return false;
  } else {
    const t1 = (-roof.halfLength - v) / dv, t2 = (roof.halfLength - v) / dv;
    enter = Math.max(enter, Math.min(t1, t2)); exit = Math.min(exit, Math.max(t1, t2));
  }
  if (enter > exit) return false;
  const dy = b.y - a.y;
  return Math.min(a.y + enter * dy, a.y + exit * dy) <= roof.top;
}

export function rainSheltered(roofs: readonly RainShelter[], point: RainPoint): boolean {
  return roofs.some(roof => roofBlocksStreak(roof, point, point));
}
