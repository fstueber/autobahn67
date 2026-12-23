import {networkBuildings,networkPlatform,travelRegion,waterAt} from './travel-network.ts';
import {citySceneryOverlap} from './city.ts';
import {cityAt,cityBounds,CITY_GROUND_HALF,cityFlyover,cityFlyoverHeight,cityParking} from './city.ts';
import {cityStation,stationGarageHoles} from './city-station.ts';
import {stationWalkWorld,stationWalkAt,moveStationWalk,type StationWalkWorld,type StationWalkPose,type StationWalkObstacle} from './station-walking.ts';
import {serviceArea,serviceAreaIds} from './service-area.ts';
import {ruralRoutes,ruralBoxes} from './rural-road.ts';
import {garageAt,garageBoxes,garagesNear,garageHole} from './garage.ts';
import {garageExitHoles} from './garage-exit.ts';
import {interchangeAt,bridgeHeight,bridgeFootprint} from './interchange.ts';
import {WALK_SPEED} from './walking.ts';
import type {WalkPoint} from './kiosk.ts';

const CELL=160;
export function bodyClear(p:StationWalkPose,boxes:readonly StationWalkObstacle[]):boolean{
 return !boxes.some(b=>{
  if(b.top<=p.y+.06||b.bottom>=p.y+1.76||Math.abs(b.x-p.x)>b.width/2+b.length/2+.5||Math.abs(b.progress-p.progress)>b.width/2+b.length/2+.5)return false;
  const dx=p.x-b.x,dp=p.progress-b.progress,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  return Math.abs(c*dx-s*dp)<b.width/2+.28&&Math.abs(s*dx+c*dp)<b.length/2+.28;
 });
}
type SolidBox={x:number;progress:number;y:number;width:number;height:number;length:number;yaw?:number};
export function walkingObstacle(b:SolidBox):StationWalkObstacle{return {...b,yaw:b.yaw??0,bottom:b.y-b.height/2,top:b.y+b.height/2};}
/** Continuous regional walking, with a bounded local obstacle cache. Elevated and
 * subterranean station geometry stays authoritative over the flat world surface. */
export class FreeWalkWorld {
 private regionKey=Infinity;
 private local:StationWalkObstacle[]=[];
 private holes:{left:number;right:number;from:number;to:number}[]=[];
 private districtKey='';
 private district?:StationWalkWorld;
 station(p:WalkPoint):StationWalkWorld|undefined{
  const c=cityAt(p.progress,p.x);
  if(!c)return;
  const key=c.id+':'+c.side;
  if(key!==this.districtKey){this.districtKey=key;this.district=stationWalkWorld(cityStation(c));}
  return this.district;
 }
 private refresh(p:WalkPoint){
  const cell=Math.floor(p.progress/CELL);if(cell===this.regionKey)return;
  this.regionKey=cell;const from=cell*CELL-100,to=(cell+1)*CELL+100;
  const garages=garagesNear(from,to);
  this.local=[...serviceAreaIds(from,to).flatMap(id=>serviceArea(id).boxes.filter(b=>b.solid)),...ruralRoutes(from,to).flatMap(r=>ruralBoxes(r).filter(b=>b.solid&&!citySceneryOverlap(b.progress,b.x,b.width/2,b.length/2))),...garages.flatMap(g=>garageBoxes(g).filter(b=>b.kind==='wall'||b.kind==='column')),...[travelRegion(p.progress)-1,travelRegion(p.progress),travelRegion(p.progress)+1].flatMap(networkBuildings).filter(b=>b.solid&&b.progress+b.length/2>=from&&b.progress-b.length/2<=to)].map(walkingObstacle);
  this.holes=[...garages.map(garageHole),...garageExitHoles(from,to),...stationGarageHoles(from,to)];
 }
 at(p:StationWalkPose,extra:readonly StationWalkObstacle[]=[],maxStep=.24):StationWalkPose|undefined{
  if(!Number.isFinite(p.x+p.progress+p.y)||Math.abs(p.x)>CITY_GROUND_HALF-.8)return;
  this.refresh(p);
  if(p.y>-.2&&p.y<.3&&waterAt(p))return;
  const platform=p.y<-10?networkPlatform(p,maxStep):undefined;if(platform!==undefined&&bodyClear({...p,y:platform},extra))return {...p,y:platform};
  const city=this.station(p);
  if(city){const hit=stationWalkAt(city,p,extra,maxStep);if(hit&&bodyClear(hit,this.local))return hit;}
  const heights:number[]=[];
  const over=interchangeAt(p.progress);
  if(over&&bridgeFootprint(p.progress,p.x,over,-.34))heights.push(bridgeHeight(over,p.x));
  const c=cityAt(p.progress,p.x);
  if(c){const f=cityFlyover(c);if(p.x>=f.left&&p.x<=f.right&&Math.abs(p.progress-f.progress)<3.15)heights.push(cityFlyoverHeight(c,p.x));}
  const g=garageAt(p.progress,p.x,p.y+.65);if(g)heights.push(g.floor);
  // A station floor may intentionally omit a void or obstacle: never fill it in
  // with a fallback ground plane. Outside districts, continuous ground is valid.
  if(!city&&!this.holes.some(h=>p.x>=h.left&&p.x<=h.right&&p.progress>=h.from&&p.progress<=h.to))heights.push(0);
  for(const y of heights.filter(h=>Math.abs(h-p.y)<=maxStep).sort((a,b)=>Math.abs(a-p.y)-Math.abs(b-p.y))){
   const hit={...p,y};if(bodyClear(hit,[...this.local,...extra,...(city?.obstacles??[])]))return hit;
  }
 }
 move(p:StationWalkPose,forward:number,side:number,dt:number,extra:readonly StationWalkObstacle[]=[]):StationWalkPose{
  const f=WALK_SPEED*Math.max(0,Math.min(.1,dt))/Math.max(1,Math.hypot(forward,side));
  const dx=(-Math.sin(p.yaw)*forward+Math.cos(p.yaw)*side)*f,dp=(Math.cos(p.yaw)*forward+Math.sin(p.yaw)*side)*f;
  const a=this.station(p),b=this.station({x:p.x+dx,progress:p.progress+dp});
  // Retain original escalator motion inside the same station.
  if(a&&b&&a===b&&p.y>6){const moved=moveStationWalk(a,p,forward,side,dt,extra);if(moved!==p)return moved;}
  return this.at({...p,x:p.x+dx,progress:p.progress+dp},extra)??this.at({...p,x:p.x+dx},extra)??this.at({...p,progress:p.progress+dp},extra)??p;
 }
 exit(car:StationWalkObstacle,y:number):StationWalkPose|undefined{
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
  for(const [u,v] of [[-car.width/2-.65,0],[car.width/2+.65,0],[0,car.length/2+.65],[0,-car.length/2-.65]]){
   const pose={x:car.x+c*u+s*v,progress:car.progress+s*u-c*v,y,yaw:car.yaw,pitch:0};
   const p=this.at(pose,[car],.42);if(p)return p;
  }
 }
 segment(a:StationWalkPose,b:StationWalkPose,extra:readonly StationWalkObstacle[]=[]):boolean{
  const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.progress-b.progress)/.12));
  let p=a;for(let i=1;i<=n;i++){const f=i/n;const hit=this.at({...p,x:a.x+(b.x-a.x)*f,progress:a.progress+(b.progress-a.progress)*f},extra);if(!hit)return false;p=hit;}return Math.abs(b.y-p.y)<.25;
 }
}
