import { citySceneryOverlap } from './city.ts';
import { roadCenter, roadSlope, ROAD_HALF, OPPOSITE_CENTER } from './driving.ts';
import { garageSceneryClear } from './garage.ts';
import { garageExitSceneryClear } from './garage-exit.ts';
import { interchangeSceneryClear } from './interchange.ts';
import { servicePavedRight, oppositeServicePavedLeft } from './road-network.ts';
import { ruralAt, ruralBands, scenicBand, ruralCenter, VILLAGE_SIDE_REACH } from './rural-road.ts';

/** A conservative rectangular footprint, rather than a centre-point test.
 * Sample all nearby cross sections, including adjacent streamed chunks. */
export function sceneryObstructsRoad(p:number,x:number,rx:number,rp:number):boolean {
  if(citySceneryOverlap(p,x,rx,rp))return true;
  if(garageSceneryClear(p,x,Math.max(rx,rp)+4)||garageExitSceneryClear(p,x,rx+4,rp+4))return true;
  for(let q=p-rp-4;q<=p+rp+4;q+=4){
    const scale=Math.hypot(1,roadSlope(q)),center=roadCenter(q);
    const overlap=(a:number,b:number)=>x+rx+4>=center+a*scale&&x-rx-4<=center+b*scale;
    if(overlap(oppositeServicePavedLeft(q)??OPPOSITE_CENTER-ROAD_HALF-4,servicePavedRight(q)??ROAD_HALF+4))return true;
    if(interchangeSceneryClear(q,x,rx+4))return true;
    const r=ruralAt(q);if(!r)continue;
    if(ruralBands(q,r).some(b=>overlap(b[0],b[1])))return true;
    const scenic=scenicBand(q,r);if(scenic&&overlap(scenic[0],scenic[1]))return true;
    if(Math.abs(q-r.village)<12&&overlap(ruralCenter(q,r)-VILLAGE_SIDE_REACH,ruralCenter(q,r)+VILLAGE_SIDE_REACH))return true;
  }
  return false;
}
/** Try the existing location first. If no nearby safe location exists,
 * omit the decoration instead of risking an obstructed road. */
export function clearSceneryX(p:number,x:number,rx:number,rp:number,side:number):number|undefined {
  for(let step=0;step<=5;step++){
    const candidate=x+side*step*(2*rx+12);
    if(!sceneryObstructsRoad(p,candidate,rx,rp))return candidate;
  }
}
