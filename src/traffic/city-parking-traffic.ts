import { citiesNear, cityParking, cityParkingBays, CITY_PARKING_HEIGHT, type City } from '../core/city.ts';
import { STEP, roadOffset, roadCenter, roadSlope } from '../core/driving.ts';
import type { TrafficPlayer, TrafficVehicle } from './traffic.ts';
import { VEHICLE_LENGTH } from './vehicle-types.ts';

export const MAX_CITY_PARKING_TRAFFIC=18;
const PROFILE={desiredSpeed:2.5,acceleration:.8,comfortableBraking:2,emergencyBraking:5,headway:1.6,minimumGap:2};
interface Point {x:number;progress:number;y:number;yaw:number;pitch:number;distance:number;reverse:boolean}
export interface ParkingVisit {points:Point[];length:number;parkAt:number;bay:{x:number;progress:number;y:number}}
/** Upper deck visit, including forward parking and reversing out. All turns
 * use tangent-continuous circular arcs; the reversal takes place at rest. */
export function cityParkingVisit(c:City, selectedBay?:ParkingVisit['bay'], connected=false):ParkingVisit {
  const b=cityParking(c),H=CITY_PARKING_HEIGHT,m=(b.deckLeft+b.deckRight)/2,R=5;
  const bay=selectedBay??cityParkingBays(c).filter(v=>v.y===H&&v.x>m).sort((a,z)=>Math.abs(a.progress-(b.westRamp+b.eastRamp)/2)-Math.abs(z.progress-(b.westRamp+b.eastRamp)/2))[0];
  const points:Point[]=[];
  const add=(x:number,progress:number,y:number,yaw:number,pitch=0,reverse=false)=>{const a=points.at(-1);points.push({x,progress,y,yaw,pitch,reverse,distance:a?a.distance+Math.hypot(x-a.x,progress-a.progress,y-a.y):0});};
  const arc=(cx:number,cp:number,start:number,delta:number,yaw:number)=>{for(let i=1;i<=20;i++){const f=i/20,a=start+delta*f;add(cx+R*Math.cos(a),cp+R*Math.sin(a),H,yaw+delta*f);}};
  if(connected){
    const x=b.left-2.65,r=5.25,p=b.westRamp-r;
    add(x,b.westRamp-21,0,0);add(x,p,0,0);
    for(let i=1;i<=24;i++){const a=i*Math.PI/48,q=x+r*(1-Math.cos(a));add(q,p+r*Math.sin(a),H*Math.max(0,q-b.left)/(b.deckLeft-b.left),-a);}
  }else add(b.left+2.6,b.westRamp,H*2.6/(b.deckLeft-b.left),-Math.PI/2,Math.atan2(H,b.deckLeft-b.left));
  add(b.deckLeft,b.westRamp,H,-Math.PI/2);add(m-R,b.westRamp,H,-Math.PI/2);
  arc(m-R,b.westRamp+R,-Math.PI/2,Math.PI/2,-Math.PI/2);
  add(m,bay.progress-R,H,0);const backStart=points.length-1;
  arc(m+R,bay.progress-R,Math.PI,-Math.PI/2,0);add(bay.x,bay.progress,H,-Math.PI/2);
  const parkAt=points.at(-1)!.distance;
  // Retrace the parking turn in reverse, retaining the body heading.
  for(const p of points.slice(backStart,-1).reverse())add(p.x,p.progress,p.y,p.yaw,p.pitch,true);
  add(m,b.eastRamp-R,H,0);arc(m+R,b.eastRamp-R,Math.PI,-Math.PI/2,0);
  add(b.deckRight,b.eastRamp,H,-Math.PI/2);add(b.right-2.6,b.eastRamp,H*2.6/(b.right-b.deckRight),-Math.PI/2,-Math.atan2(H,b.right-b.deckRight));
  if(connected){
    const x=b.right-2.6,r=5.25;
    for(let i=1;i<=24;i++){const a=i*Math.PI/48,q=x+r*Math.sin(a);add(q,b.eastRamp-r*(1-Math.cos(a)),H*Math.max(0,b.right-q)/(b.right-b.deckRight),-Math.PI/2-a);}
    add(b.right+2.65,b.eastRamp-18,0,-Math.PI);
  }
  return {points,length:points.at(-1)!.distance,parkAt,bay};
}
export function cityParkingPose(route:ParkingVisit,distance:number):Point {
  const d=Math.max(0,Math.min(route.length,distance));let i=1;while(i<route.points.length-1&&route.points[i].distance<d)i++;
  const a=route.points[i-1],b=route.points[i],t=(d-a.distance)/(b.distance-a.distance||1);
  return {x:a.x+(b.x-a.x)*t,progress:a.progress+(b.progress-a.progress)*t,y:a.y+(b.y-a.y)*t,yaw:a.yaw+(b.yaw-a.yaw)*t,pitch:Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.progress-a.progress))*(b.reverse?-1:1),distance:d,reverse:b.reverse};
}
interface Run {key:string;route:ParkingVisit;distance:number;wait:number;parked:boolean;vehicle:TrafficVehicle;hold:number}
const worldX=(v:{progress:number;offset:number})=>roadCenter(v.progress)+v.offset*Math.hypot(1,roadSlope(v.progress));
const base=(id:string,p:Point,speed:number):TrafficVehicle=>({id,kind:'sedan',direction:Math.cos(p.yaw)<0?-1:1,lane:0,progress:p.progress,offset:roadOffset(p.x,p.progress),groundY:p.y,poseYaw:p.yaw,posePitch:p.pitch,speed,profile:PROFILE,color:0x507a97,acceleration:0,braking:speed===0});
export class CityParkingTraffic {
  private key:number|undefined;private parked:TrafficVehicle[]=[];private runs:Run[]=[];private serial=0;
  get vehicles():TrafficVehicle[]{return [...this.parked,...this.runs.map(r=>r.vehicle)];}
  reportContact(id:string){const r=this.runs.find(r=>r.vehicle.id===id);if(r)r.hold=2;}
  clearNear(p:number){this.parked=this.parked.filter(v=>Math.abs(v.progress-p)>15);this.runs=this.runs.filter(r=>Math.abs(r.vehicle.progress-p)>15);this.key=undefined;}
  step(player:TrafficPlayer|undefined,traffic:readonly TrafficVehicle[]=[]){
    const cities=player?citiesNear(player.progress-110,player.progress+110):[],id=cities[0]?.id;
    if(id===undefined||!player||Math.abs(player.offset)<75){this.key=undefined;this.parked=[];this.runs=[];return;}
    const px=player.garagePlayer?.x??worldX(player),pp=player.progress,py=player.garagePlayer?.y??.75;
    const near=(p:Point,r:number)=>Math.abs(py-p.y-.75)<1.9&&Math.hypot(px-p.x,pp-p.progress)<r;
    const blocked=(p:Point)=>near(p,5)||traffic.some(v=>Math.abs((v.groundY??0)-p.y)<1.9&&Math.hypot(worldX(v)-p.x,v.progress-p.progress)<3+VEHICLE_LENGTH[v.kind]/2);
    if(id!==this.key){this.key=id;this.parked=[];this.runs=[];for(const c of cities){const b=cityParking(c),m=(b.deckLeft+b.deckRight)/2;
      for(const y of [0,CITY_PARKING_HEIGHT]){const bays=cityParkingBays(c).filter(v=>v.y===y&&v.x<m);for(const n of [1,4,7]){const bay=bays[n];if(!bay)continue;const p={...bay,yaw:Math.PI/2,pitch:0,distance:0,reverse:false};if(!near(p,5))this.parked.push(base(`city-park:${c.id}:${c.side}:${y}:${n}`,p,0));}}
    }}
    for(const c of cities){const key=`${c.id}:${c.side}`;if(this.runs.some(r=>r.key===key))continue;const b=cityParking(c),mid=(b.deckLeft+b.deckRight)/2;
      const available=cityParkingBays(c).filter(v=>v.y===CITY_PARKING_HEIGHT&&v.x>mid&&v.progress>b.westRamp+15&&v.progress<b.eastRamp-15&&!blocked({...v,yaw:-Math.PI/2,pitch:0,distance:0,reverse:false}));
      if(!available.length)continue;
      const route=cityParkingVisit(c,available[this.serial%available.length],true),p=cityParkingPose(route,0);if(near(p,35)||blocked(p))continue;this.runs.push({key,route,distance:0,wait:0,parked:false,hold:0,vehicle:base(`city-visit:${key}:${this.serial++}`,p,0)});}
    for(const r of this.runs){const old=r.vehicle;r.hold=Math.max(0,r.hold-STEP);
      if(r.parked&&r.wait>0){r.wait-=STEP;continue;}
      const limit=r.parked?r.route.length:r.route.parkAt,remaining=limit-r.distance;
      const stop=r.hold>0||[0,2,4,6].some(d=>blocked(cityParkingPose(r.route,Math.min(limit,r.distance+d))));
      const speed=stop?0:Math.min(PROFILE.desiredSpeed,old.speed+PROFILE.acceleration*STEP,Math.sqrt(Math.max(0,2*PROFILE.comfortableBraking*remaining)));
      r.distance=Math.min(limit,r.distance+speed*STEP);if(limit-r.distance<.002)r.distance=limit;
      const p=cityParkingPose(r.route,r.distance),done=r.distance===limit;
      r.vehicle={...base(old.id,p,done?0:speed),acceleration:((done?0:speed)-old.speed)/STEP,braking:done||speed<old.speed};
      if(done&&!r.parked){r.parked=true;r.wait=12;}
    }
    this.runs=this.runs.filter(r=>r.distance<r.route.length||near(cityParkingPose(r.route,r.route.length),45));
  }
}
