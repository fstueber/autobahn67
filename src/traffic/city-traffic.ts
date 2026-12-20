import { roadCenter, roadSlope, roadOffset, STEP } from '../core/driving.ts';
import { citiesNear, cityStreets, citySignalPhase, cityCrosswalks, cityWalkGreen, cityCrossingClosed, cityWalkPhase, CITY_HALF, type CityStreet, type CityCrosswalk } from '../core/city.ts';
import { advanceDriver, driverAcceleration, weatherDriver, type DriverProfile, type Leader } from './driver.ts';
import type { TrafficPlayer, TrafficVehicle } from './traffic.ts';
import type { Pedestrian } from './pedestrians.ts';
import { VEHICLE_LENGTH } from './vehicle-types.ts';

export const MAX_CITY_TRAFFIC=40;
const PROFILE:DriverProfile={desiredSpeed:50/3.6,acceleration:1.7,comfortableBraking:2.5,emergencyBraking:7,headway:1.4,minimumGap:2.5};
const COLORS=[0x336799,0xbb363c,0xd5d9db,0x44484d,0xc0a544,0x397d65];
const worldX=(p:number,o:number)=>roadCenter(p)+o*Math.hypot(1,roadSlope(p));
interface Lane {id:string; district:number; street:CityStreet; direction:1|-1; fixed:number; from:number; to:number}
interface Turn {target:Lane; crossing:number; start:number; end:number; distance:number; active:boolean; side:1|-1}
interface Car {lane:Lane; s:number; vehicle:TrafficVehicle; yieldTime:number;turn?:Turn}
const turnRadius=(side:1|-1)=>8.5-side*2.35;
const turnLength=(turn:Turn)=>turnRadius(turn.side)*Math.PI/2;
function planTurn(lane:Lane,s:number,lanes:Lane[],side:1|-1):Turn|undefined {
  const d=lane.direction,axis=lane.street.axis,otherAxis=axis==='x'?'progress':'x',otherDirection=(axis==='x'?-d*side:d*side) as 1|-1;
  for(const crossing of lane.street.crossings.slice().sort((a,b)=>d*(a-b))){
    const start=crossing-d*(CITY_HALF+3.5),end=lane.street.fixed+otherDirection*(CITY_HALF+3.5);
    if(d*(start-s)<18||start<lane.from||start>lane.to)continue;
    const target=lanes.find(v=>v.district===lane.district&&v.id.split(':')[0]===lane.id.split(':')[0]&&v.street.axis===otherAxis&&v.street.fixed===crossing&&v.direction===otherDirection);
    if(!target||end<target.from||end>target.to)continue;
    return {target,crossing,start,end,distance:0,active:false,side};
  }
}
function turnPose(lane:Lane,turn:Turn,distance:number){
  const a=position(lane,turn.start),b=position(turn.target,turn.end),f=Math.min(Math.PI/2,distance/turnRadius(turn.side));
  const dx=b.x-a.x,dp=b.p-a.p;
  const x=a.x+dx*(lane.street.axis==='x'?Math.sin(f):1-Math.cos(f)),p=a.p+dp*(lane.street.axis==='x'?1-Math.cos(f):Math.sin(f));
  const yaw=pose(lane,turn.start).poseYaw-turn.side*f;
  return {x,p,yaw};
}
function reservesCrossing(c:Car,x:number,p:number):boolean {
  const t=c.turn;if(!t?.active)return false;
  return c.lane.street.axis==='x'?Math.abs(t.crossing-x)<.01&&Math.abs(c.lane.street.fixed-p)<.01:Math.abs(c.lane.street.fixed-x)<.01&&Math.abs(t.crossing-p)<.01;
}
function carPosition(c:Car){return c.turn?.active?turnPose(c.lane,c.turn,c.turn.distance):position(c.lane,c.s);}
const half=(v:TrafficVehicle)=>VEHICLE_LENGTH[v.kind]/2;
function position(l:Lane,s:number){return l.street.axis==='x'?{x:s,p:l.fixed}:{x:l.fixed,p:s};}
function pose(l:Lane,s:number){const {x,p}=position(l,s);return {progress:p,offset:roadOffset(x,p),poseYaw:l.street.axis==='x'?-l.direction*Math.PI/2:l.direction===1?0:Math.PI};}

/** Fixed-step traffic on the urban grid. Rendering and collisions consume the
 * same TrafficVehicle poses. Through lanes stop before signals and other cars. */
export class CityTraffic {
  private key:number|undefined;
  private lanes:Lane[]=[];
  private cars:Car[]=[];
  private serial=0;
  private crossings:CityCrosswalk[]=[];
  private walkers=new Map<string,{cycle:number;started?:number;direction:1|-1}>();
  private people:Pedestrian[]=[];
  get pedestrians():readonly Pedestrian[]{return this.people;}

  get vehicles():TrafficVehicle[]{return this.cars.map(c=>c.vehicle);}
  clearNear(p:number){this.cars=this.cars.filter(c=>Math.abs(c.vehicle.progress-p)>25);}
  reportContact(id:string){const c=this.cars.find(c=>c.vehicle.id===id);if(c)c.yieldTime=2;}
  step(player:TrafficPlayer|undefined,time:number,risk:number,buses:readonly TrafficVehicle[]=[]):void {
    buses=buses.filter(v=>Math.abs(v.groundY??0)<1.9);
    const cities=player?citiesNear(player.progress-110,player.progress+110):[];
    const id=cities[0]?.id;
    if(id===undefined||!player||(id!==this.key&&Math.abs(player.offset)<75)||Math.abs(player.offset)>950&&!player.garagePlayer){this.key=undefined;this.lanes=[];this.cars=[];this.crossings=[];this.walkers.clear();this.people=[];return;}
    if(id!==this.key){
      this.key=id;this.cars=[];this.lanes=[];this.crossings=cities.flatMap(cityCrosswalks);this.walkers.clear();
      for(const c of cities)for(const street of cityStreets(c)){
        // Outer longitudinal streets remain player-drivable. AI crossing traffic
        // uses the two inner streets; it does not spawn inside edge junctions.
        if(street.axis==='progress'&&(street.fixed===c.columns[0]||street.fixed===c.columns.at(-1)))continue;
        for(const direction of [-1,1] as const){
          const fixed=street.fixed+(street.axis==='x'?-direction:direction)*2.35;
          this.lanes.push({id:`${c.side}:${street.axis}:${street.fixed}:${direction}`,district:c.id,street,direction,fixed,from:street.from+18,to:street.to-18});
        }
      }
    }
    const px=player.garagePlayer?.x??worldX(player.progress,player.offset),pp=player.progress;
    const playerGround=(player.garagePlayer?.y??.75)>0&&(player.garagePlayer?.y??.75)<3;
    const nearPlayer=(x:number,p:number,r:number)=>playerGround&&Math.hypot(x-px,p-pp)<r;
    const occupied=(x:number,p:number,r:number)=>this.cars.some(c=>{const q=carPosition(c);return Math.hypot(x-q.x,p-q.p)<r;});
    // Two vehicles per lane, with insertion outside immediate player clearance.
    for(const lane of this.lanes){
      if(this.cars.length>=MAX_CITY_TRAFFIC)break;
      const count=this.cars.filter(c=>c.lane===lane).length;if(count>=2)continue;
      const d=lane.direction,entry=d===1?lane.from:lane.to;
      const s=count===0?entry+d*45:entry;
      const candidates=[s,entry];
      for(const q of candidates){
        if(q<lane.from||q>lane.to||lane.street.crossings.some(k=>Math.abs(q-k)<12)||lane.street.axis==='progress'&&this.crossings.some(w=>w.x===lane.street.fixed&&Math.abs(q-w.progress)<14))continue;
        const {x,p}=position(lane,q);if(nearPlayer(x,p,42)||occupied(x,p,20)||buses.some(v=>Math.hypot(worldX(v.progress,v.offset)-x,v.progress-p)<20))continue;
        const serial=this.serial++,profile={...PROFILE};
        const vehicle:TrafficVehicle={id:`city:${id}:${serial}`,kind:serial%4===0?'hatchback':'sedan',direction:d,lane:0,...pose(lane,q),speed:8,color:COLORS[serial%COLORS.length],profile,acceleration:0,braking:false};
        this.cars.push({lane,s:q,vehicle,yieldTime:0,turn:serial%3===0?planTurn(lane,q,this.lanes,serial%2===0?1:-1):undefined});break;
      }
    }
    const retired=new Set<Car>();
    // Front-to-back on each lane. A crossing already occupied by perpendicular
    // traffic is held clear even after the lights have changed.
    this.cars.sort((a,b)=>a.lane.id.localeCompare(b.lane.id)||a.lane.direction*(b.s-a.s));
    for(const c of this.cars){
      const {lane:l,vehicle:v}=c,d=l.direction,axis=l.street.axis,profile=weatherDriver(v.profile,risk);
      const turn=c.turn;
      if(turn?.active){
        c.yieldTime=Math.max(0,c.yieldTime-STEP);
        const q=turnPose(l,turn,Math.min(turnLength(turn),turn.distance+4));
        const blocked=c.yieldTime>0||nearPlayer(q.x,q.p,5)||buses.some(b=>Math.hypot(worldX(b.progress,b.offset)-q.x,b.progress-q.p)<9)||this.cars.some(o=>o!==c&&!retired.has(o)&&Math.hypot(carPosition(o).x-q.x,carPosition(o).p-q.p)<4.5);
        const speed=blocked?0:Math.min(4.5,v.speed+profile.acceleration*STEP);
        turn.distance=Math.min(turnLength(turn),turn.distance+speed*STEP);
        const p=turnPose(l,turn,turn.distance);
        c.vehicle={...v,progress:p.p,offset:roadOffset(p.x,p.p),poseYaw:p.yaw,speed,acceleration:(speed-v.speed)/STEP,braking:speed<v.speed,indicator:turn.side,indicatorOn:Math.floor(time*2)%2===0};
        if(turn.distance===turnLength(turn)){c.lane=turn.target;c.s=turn.end;c.turn=undefined;c.vehicle={...c.vehicle,...pose(c.lane,c.s),direction:c.lane.direction,indicator:undefined,indicatorOn:false};}
        continue;
      }
      let leader:Leader|undefined,maxDistance=Infinity;
      const add=(gap:number,speed:number,clearance=1.5)=>{if(!leader||gap<leader.gap)leader={gap,speed};maxDistance=Math.min(maxDistance,Math.max(0,gap-clearance));};
      for(const other of this.cars){if(other===c||retired.has(other)||other.lane!==l||d*(other.s-c.s)<=0)continue;add(d*(other.s-c.s)-half(v)-half(other.vehicle),other.vehicle.speed);}
      for(const bus of buses){const x=worldX(bus.progress,bus.offset),along=axis==='x'?x:bus.progress,across=axis==='x'?bus.progress:x;
        if(Math.abs(across-l.fixed)<2.5&&d*(along-c.s)>=0)add(d*(along-c.s)-half(v)-half(bus),0);}
      const playerAlong=axis==='x'?px:pp,playerAcross=axis==='x'?pp:px;
      if(playerGround&&Math.abs(playerAcross-l.fixed)<(player.halfLength??2.3)+1.4&&d*(playerAlong-c.s)>=0)add(d*(playerAlong-c.s)-half(v)-(player.halfLength??2.3),0);
      for(const crossing of l.street.crossings){
        const line=crossing-d*(CITY_HALF+3.5),gap=d*(line-c.s);
        if(gap<-.02||gap>65)continue;
        const point=axis==='x'?{x:crossing,p:l.street.fixed}:{x:l.street.fixed,p:crossing};
        const blocked=this.cars.some(o=>{if(o===c||retired.has(o)||o.lane.street.axis===axis&&!o.turn?.active)return false;const q=carPosition(o);return reservesCrossing(o,point.x,point.p)||Math.abs(q.x-point.x)<CITY_HALF+2.5&&Math.abs(q.p-point.p)<CITY_HALF+2.5;});
        if(citySignalPhase(time,l.district,axis)!=='green'||blocked||buses.some(v=>Math.abs(v.progress-point.p)<9&&Math.abs(worldX(v.progress,v.offset)-point.x)<9)||nearPlayer(point.x,point.p,7))add(gap+1.5,0,1.5);
      }
      if(axis==='progress')for(const w of this.crossings){
        if(w.x!==l.street.fixed)continue;
        const line=w.progress-d*(6.5+half(v)),gap=d*(line-c.s);
        if(gap>=-.02&&gap<65&&(cityCrossingClosed(time,w.cityId)||this.people.some(person=>person.id===`walk:${w.id}`&&person.moving)))add(gap+1.5,0,1.5);
      }
      const end=d===1?l.to:l.from,remaining=Math.max(0,d*(end-c.s));
      if(turn){
        const gap=d*(turn.start-c.s),cross=axis==='x'?{x:turn.crossing,p:l.street.fixed}:{x:l.street.fixed,p:turn.crossing};
        const clear=citySignalPhase(time,l.district,axis)==='green'&&!nearPlayer(cross.x,cross.p,13)&&!buses.some(v=>Math.hypot(worldX(v.progress,v.offset)-cross.x,v.progress-cross.p)<16)&&!this.cars.some(o=>{
          if(o===c||retired.has(o))return false;const q=carPosition(o);
          const opposing=o.lane.street.axis===axis&&o.lane.street.fixed===l.street.fixed&&o.lane.direction===-d;
          const oncomingGap=-d*(turn.crossing-o.s);
          return reservesCrossing(o,cross.x,cross.p)||Math.hypot(q.x-cross.x,q.p-cross.p)<7.5||turn.side===-1&&opposing&&oncomingGap>=0&&oncomingGap<Math.max(14,o.vehicle.speed*3+9)&&o.vehicle.speed>.4||o.lane===turn.target&&Math.abs(o.s-turn.end)<24||o.turn?.active&&o.turn.target===turn.target;
        });
        if(gap<=.12&&clear&&v.speed<.35){c.s=turn.start;turn.active=true;c.vehicle={...v,...pose(l,c.s),speed:0,braking:true};continue;}
        if(gap>=-.02)add(gap+profile.minimumGap,0,profile.minimumGap);
      }
      c.yieldTime=Math.max(0,c.yieldTime-STEP);
      const a=c.yieldTime>0?-profile.emergencyBraking:driverAcceleration(profile,v.speed,leader),motion=advanceDriver(v.speed,a);
      const distance=Math.max(0,Math.min(motion.distance,maxDistance,remaining));
      c.s+=d*distance;
      const speed=distance<motion.distance?Math.min(motion.speed,distance/STEP):motion.speed;
      c.vehicle={...v,...pose(l,c.s),indicator:turn&&d*(turn.start-c.s)<30?turn.side:undefined,indicatorOn:!!turn&&d*(turn.start-c.s)<30&&Math.floor(time*2)%2===0,speed,acceleration:(speed-v.speed)/STEP,braking:speed<v.speed-.01||speed<.2};
      const {x,p}=position(l,c.s);if(remaining-distance<1e-5&&!nearPlayer(x,p,45))retired.add(c);
    }
    this.cars=this.cars.filter(c=>!retired.has(c));
    // Each group waits on the pavement, starts only on green with a clear
    // carriageway, and finishes before the next vehicle green phase.
    this.people=[];
    for(const w of this.crossings){
      const phase=cityWalkPhase(time,w.cityId),cycle=Math.floor((time+w.cityId*7)/52);
      let state=this.walkers.get(w.id);
      if(!state||state.cycle!==cycle){state={cycle,direction:cycle%2===0?1:-1};this.walkers.set(w.id,state);}
      if(state.started===undefined&&cityWalkGreen(time,w.cityId)&&!nearPlayer(w.x,w.progress,14)&&!this.cars.some(c=>{const q=carPosition(c);return Math.abs(q.x-w.x)<5&&Math.abs(q.p-w.progress)<6.5;})&&!buses.some(v=>Math.abs(worldX(v.progress,v.offset)-w.x)<7&&Math.abs(v.progress-w.progress)<10))state.started=phase;
      const elapsed=state.started===undefined?0:Math.min(8.5,Math.max(0,phase-state.started)),moving=state.started!==undefined&&elapsed<8.5;
      const x=w.x+state.direction*(-6.4+12.8*elapsed/8.5);
      this.people.push({id:`walk:${w.id}`,x,progress:w.progress,yaw:-state.direction*Math.PI/2,color:0x527b9a,moving,stride:elapsed*1.5});
    }

  }
}
