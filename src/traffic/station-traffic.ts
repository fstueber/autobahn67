import { walkObstacles, type Obstacle } from '../core/walking.ts';
import { startShopVisit, stepShopVisit, type ShopVisit, type Pedestrian } from './pedestrians.ts';
import { STEP, LANE_WIDTH, roadOffset } from '../core/driving.ts';
import { roadX } from '../core/guardrails.ts';
import { FIRST_EXIT, SERVICE_INTERVAL, serviceSection, oppositeServiceSection, stationStart, stationWorldOffset, stationLocalOffset } from '../core/road-network.ts';
import { serviceArea, type FuelBay } from '../core/service-area.ts';
import { seededRandom } from '../core/scenery.ts';
import { VEHICLE_LENGTH, VEHICLE_WIDTH, trafficPose, type TrafficPlayer, type TrafficVehicle } from './traffic.ts';
import { visitDestinations, visitPose, visitRoute, type VisitDestination, type VisitPoint } from './station-visits.ts';
import { MAX_FUEL_VISITORS, MAX_STATION_TRAFFIC } from './station-limits.ts';
export { MAX_STATION_TRAFFIC } from './station-limits.ts';
const WAIT_AT = 112, MERGE_GATE = 475, MERGE_AT = 520;
const PROFILE = { desiredSpeed: 85/3.6, acceleration: 1.4, comfortableBraking: 2, headway: 1.8, minimumGap: 2, emergencyBraking: 7 };
type RoadPhase = 'incoming' | 'waiting' | 'approach' | 'fuel' | 'leave' | 'exit' | 'merge';
type Phase = RoadPhase | 'visit-in' | 'visit-stay' | 'visit-out';
interface Visitor { car: TrafficVehicle; phase: Phase; bay?: FuelBay; timer: number; yieldTime: number; visit?: VisitDestination; route?: VisitPoint[]; distance?: number; shopper?: ShopVisit; shoppingStarted?: boolean }
const smooth = (t: number) => { const x = Math.max(0, Math.min(1,t)); return x*x*(3-2*x); };
const blend = (a:number,b:number,d:number,from:number,to:number) => a+(b-a)*smooth((d-from)/(to-from));
const offsetOf = (b: FuelBay) => roadOffset(b.x,b.progress);
const bayNearPlayer = (bay: FuelBay, player: TrafficPlayer) => Math.abs(bay.progress-player.progress)<5.5 && Math.abs(offsetOf(bay)-player.offset)<3;

/** Station-local route in road coordinates. Two bypass aisles avoid the pump islands,
 * occupied neighbouring bays, the shop and the workshop. */
export function stationOffset(start: number, d: number, phase: RoadPhase, bay?: FuelBay, direction:1|-1=1): number {
  const id=direction===1?0:.5, world=(o:number)=>stationWorldOffset(id,o), local=(o:number)=>stationLocalOffset(id,o);
  const centerAt=(d:number)=>local((direction===1?serviceSection(start+d):oppositeServiceSection(start-d))!.center);
  return world(localOffset());
  function localOffset():number {
  if (phase==='incoming') return d<0 ? centerAt(d) : blend(30,35,d,92,WAIT_AT);
  if (phase==='waiting') return 35;
  if (phase==='exit' || phase==='merge') {
    const center=centerAt(Math.min(d,MERGE_AT));
    return d<=MERGE_GATE ? center : blend(center,LANE_WIDTH,d,MERGE_GATE,MERGE_AT);
  }
  if (!bay) throw new Error('Missing station bay');
  const target=local(offsetOf(bay)), bd=direction*(bay.progress-start), aisle=target<49?39.5:57.8;
  if (phase==='fuel') return target;
  if (phase==='approach') return d<128 ? blend(35,aisle,d,WAIT_AT,128) : blend(aisle,target,d,bd-10,bd);
  return d<194 ? blend(target,aisle,d,bd,bd+10) : blend(aisle,30,d,194,224);
  }
}

/** Deterministic, bounded local visitors. One manoeuvre in the pump area at a
 * time, one waiting position, and at most two vehicles on the exit ramp.
 * The motorway simulation remains authoritative after a safe merge. */
export class StationTraffic {
  private visitors: Visitor[] = [];
  private walkingObstacles: Obstacle[] = [];
  get pedestrians(): Pedestrian[] { return this.visitors.flatMap(v=>v.shopper && v.shopper.phase!=='done' ? [v.shopper.person] : []); }
  private pedestrianObstacles(player:TrafficPlayer):Obstacle[] {
    return [...this.walkingObstacles,...this.visitors.map(v=>{const p=trafficPose(v.car,0);return {x:p.x,progress:v.car.progress,yaw:p.yaw,width:VEHICLE_WIDTH[v.car.kind],length:VEHICLE_LENGTH[v.car.kind]};}),{x:roadX(player.progress,player.offset),progress:player.progress,yaw:0,width:2.1,length:4.8}];
  }
  private updateShopVisitors(player:TrafficPlayer):void {
    if(this.stationId===undefined)return;
    const candidates=this.visitors.filter(v=>v.phase==='visit-stay'&&v.visit?.kind==='parking');
    if(!candidates.length)return;
    const obstacles=this.pedestrianObstacles(player);
    for(const v of candidates){
      if(!v.shoppingStarted){v.shoppingStarted=true;const p=trafficPose(v.car,0);v.shopper=startShopVisit(this.stationId,{x:p.x,progress:v.car.progress,yaw:p.yaw,width:VEHICLE_WIDTH[v.car.kind],length:VEHICLE_LENGTH[v.car.kind]},obstacles,v.car.id,Number(v.visit!.bay.id.split('-').at(-1)));}
      if(v.shopper)stepShopVisit(this.stationId,v.shopper,STEP,obstacles);
    }
  }
  private stationId: number | undefined;
  private start = 0;
  private bays: FuelBay[] = [];
  private serial = 0;
  private destinations: VisitDestination[] = [];
  private repairBays: FuelBay[] = [];
  private carParking: FuelBay[] = [];
  private truckParking: FuelBay[] = [];
  private preferVisit = false;
  private visitDelay = 0;
  private visitCursor = 0;
  private assignmentDelay = 0;
  private random = seededRandom(0);
  private readonly seed: number;
  private readonly direction:1|-1;
  constructor(seed = 2026, direction:1|-1=1) { this.seed=seed; this.direction=direction; }
  private progressAt(d:number):number {return this.start+this.direction*d;}
  private localDistance(p:number):number {return this.direction*(p-this.start);}
  private worldOffset(o:number):number {return stationWorldOffset(this.direction===1?0:.5,o);}
  private routeOffset(d:number,phase:RoadPhase,bay?:FuelBay):number {return stationOffset(this.start,d,phase,bay,this.direction);}
  private hiddenArrival(player:TrafficPlayer):boolean {const d=(player.viewDirection??this.direction)*(this.progressAt(-120)-player.progress);return d< -240||d>860;}

  get merging(): TrafficVehicle[] { return this.visitors.filter(v=>v.phase==='merge').map(v=>v.car); }
  get vehicles(): TrafficVehicle[] { return this.visitors.map(v=>v.car); }
  private create(d:number, phase:RoadPhase, bay?:FuelBay):Visitor {
    const offset=this.routeOffset(d,phase,bay);
    const progress=this.progressAt(d);
    const car:TrafficVehicle={id:`station:${this.stationId}:${this.serial++}`,kind:this.random()<.5?'hatchback':'sedan',direction:this.direction,lane:0,progress,offset,speed:0,color:[0xa62b30,0x315b91,0xb9c1c8,0x29313b,0xeeeeea,0x426b58][Math.floor(this.random()*6)],profile:PROFILE,acceleration:0,braking:false,poseYaw:bay?.yaw};
    return {car,phase,bay,timer:30+this.random()*45,yieldTime:0};
  }
  private load(id:number,player:TrafficPlayer):void {
    this.stationId=id; this.start=stationStart(id);
    const area=serviceArea(id); this.walkingObstacles=walkObstacles(area.boxes); this.bays=area.bays; this.repairBays=area.repairBays;
    this.carParking=area.carParking; this.truckParking=area.truckParking; this.destinations=visitDestinations(area);
    this.preferVisit=false; this.visitDelay=20; this.visitCursor=0;
    this.random=seededRandom(this.seed^Math.imul(Math.floor(id)+1,0x9e3779b1)^(this.direction===-1?0x51c0a91:0));
    this.visitors=[]; this.assignmentDelay=0;
    const count=4+Math.floor(this.random()*3);
    const candidates=this.bays.map(b=>({b,key:this.random()})).sort((a,b)=>a.key-b.key).map(v=>v.b);
    for (const b of candidates.slice(0,count)) if (!bayNearPlayer(b,player)) this.visitors.push(this.create(this.localDistance(b.progress),'fuel',b));
    if (Math.abs(this.localDistance(player.progress)-WAIT_AT)>6 || Math.abs(player.offset-this.worldOffset(35))>3) this.visitors.push(this.create(WAIT_AT,'waiting'));
    for (const visit of this.destinations) if(!this.playerNearVisit(visit,player)) {
      const v=this.createVisit(visit,true); this.visitors.push(v);
    }
  }
  private playerNearVisit(visit:VisitDestination,player:TrafficPlayer):boolean {
    return Math.abs(player.progress-visit.bay.progress)<(visit.kind==='truck'?12:5.5) && Math.abs(player.offset-offsetOf(visit.bay))<5;
  }
  private dwell(visit:VisitDestination):number { return (visit.kind==='workshop'?50:visit.kind==='truck'?70:35)+this.random()*40; }
  private createVisit(visit:VisitDestination, parked:boolean):Visitor {
    const v=this.create(-120,'incoming');
    v.visit=visit; v.phase=parked?'visit-stay':'visit-in'; v.timer=this.dwell(visit); v.distance=0;
    if(!parked) v.route=visitRoute(this.start,visit,false);
    const pose=parked?{progress:visit.bay.progress,offset:offsetOf(visit.bay),yaw:visit.bay.yaw}:v.route![0];
    v.car={...v.car,kind:visit.vehicle,profile:visit.kind==='truck'?{...PROFILE,desiredSpeed:82/3.6,acceleration:.8,comfortableBraking:1.6,headway:2.2,minimumGap:3,emergencyBraking:5}:PROFILE,progress:pose.progress,offset:pose.offset,poseYaw:pose.yaw};
    return v;
  }
  /** Compare actual oriented vehicle footprints in world coordinates. The same
   * pose is consumed by the renderer and by the Rapier proxy. */
  private blocked(v:Visitor,progress:number,offset:number,yaw:number,player:TrafficPlayer,speed:number):boolean {
    const x=roadX(progress,offset),z=-progress;
    const axes=(a:number)=>[[Math.cos(a),-Math.sin(a)],[Math.sin(a),Math.cos(a)]];
    const a=axes(yaw), width=VEHICLE_WIDTH[v.car.kind]/2+.25,length=VEHICLE_LENGTH[v.car.kind]/2+.35+speed*.25;
    const dot=(u:number[],w:number[])=>u[0]*w[0]+u[1]*w[1];
    const overlaps=(px:number,pz:number,pyaw:number,pw:number,pl:number)=>{
      const d=[px-x,pz-z],b=axes(pyaw);
      return [...a,...b].every(u=>Math.abs(dot(d,u))<width*Math.abs(dot(a[0],u))+length*Math.abs(dot(a[1],u))+pw*Math.abs(dot(b[0],u))+pl*Math.abs(dot(b[1],u)));
    };
    // TrafficPlayer does not expose heading; use a conservative square envelope.
    if(overlaps(roadX(player.progress,player.offset),-player.progress,0,2.4,2.4)) return true;
    if(this.pedestrians.some(p=>overlaps(p.x,-p.progress,0,.45,.45)) || player.walker && overlaps(player.walker.x,-player.walker.progress,0,.5,.5))return true;
    return this.visitors.some(o=>{ if(o===v)return false; const p=trafficPose(o.car,0); return overlaps(p.x,p.z,p.yaw,VEHICLE_WIDTH[o.car.kind]/2,VEHICLE_LENGTH[o.car.kind]/2); });
  }
  private startVisit(player:TrafficPlayer):boolean {
    if(this.visitors.filter(v=>v.phase==='exit'||v.phase==='merge').length>=2) return false;
    // Rotate arrival assignments so parking cannot starve truck/workshop visits.
    // Let a free destination remain available for a short time after departure.
    const hidden=this.hiddenArrival(player);
    if(this.visitDelay<=0 && hidden && this.visitors.length<MAX_STATION_TRAFFIC) {
      for(let i=0;i<this.destinations.length;i++) {
        const index=(this.visitCursor+i)%this.destinations.length,d=this.destinations[index];
        if(this.playerNearVisit(d,player)||this.occupied(d.bay)||this.visitors.some(v=>v.visit?.bay.id===d.bay.id)) continue;
        this.visitors.push(this.createVisit(d,false));this.visitCursor=(index+1)%this.destinations.length;this.visitDelay=20;return true;
      }
    }
    const done=this.visitors.find(v=>v.phase==='visit-stay'&&v.timer<=0&&(!v.shopper||v.shopper.phase==='done'));
    if(done) { done.phase='visit-out'; done.route=visitRoute(this.start,done.visit!,true); done.distance=0; return true; }
    return false;
  }
  private stepVisit(v:Visitor,player:TrafficPlayer,weatherRisk:number):void {
    if(v.phase==='visit-stay') {v.timer-=STEP;return;}
    const route=v.route!,distance=v.distance!,end=route.at(-1)!.distance;
    const now=visitPose(route,distance);
    const turn=now.reverse?route.find(p=>!p.reverse):undefined;
    // Come to a stop at the direction change before driving forward again.
    const stop=turn && turn.distance>distance+1e-7?turn.distance:end;
    const through=this.localDistance(now.progress)<0 || Math.abs(now.offset-this.worldOffset(30))<.6;
    const cap=(now.reverse?2.2:through?8:v.visit!.kind==='truck'?3.4:4.2)*(1-.25*Math.max(0,Math.min(1,weatherRisk)));
    const speed=Math.min(cap,Math.sqrt(4*Math.max(0,stop-distance)),v.car.speed+1.5*STEP);
    const next=Math.min(stop,distance+speed*STEP),pose=visitPose(route,next);
    if(v.yieldTime>0||this.blocked(v,pose.progress,pose.offset,pose.yaw,player,speed)) {v.car={...v.car,speed:0,acceleration:0,braking:true};return;}
    v.distance=next;v.car={...v.car,progress:pose.progress,offset:pose.offset,poseYaw:pose.yaw,speed:next===stop?0:speed,acceleration:((next===stop?0:speed)-v.car.speed)/STEP,braking:next===stop||speed<v.car.speed-.01};
    if(next>=end-1e-7) {
      v.car={...v.car,speed:0,braking:true}; v.route=undefined;
      if(v.phase==='visit-in') {v.phase='visit-stay';v.timer=this.dwell(v.visit!);}
      else {v.phase='exit';this.visitDelay=12;}
    }
  }
  /** Reservations prevent double assignment. Physical occupation additionally
   * protects a driver who gets to a reserved bay before its AI visitor. */
  occupied(bay:FuelBay):boolean {
    return this.visitors.some(v=> {
      const p=trafficPose(v.car,0),dx=p.x-bay.x,dz=p.z+bay.progress;
      const c=Math.cos(bay.yaw),s=Math.sin(bay.yaw),delta=p.yaw-bay.yaw;
      return Math.abs(c*dx-s*dz)<bay.width/2+(VEHICLE_WIDTH[v.car.kind]*Math.abs(Math.cos(delta))+VEHICLE_LENGTH[v.car.kind]*Math.abs(Math.sin(delta)))/2 &&
        Math.abs(s*dx+c*dz)<bay.length/2+(VEHICLE_LENGTH[v.car.kind]*Math.abs(Math.cos(delta))+VEHICLE_WIDTH[v.car.kind]*Math.abs(Math.sin(delta)))/2;
    });
  }
  reserved(bay:FuelBay):boolean { return this.visitors.some(v=>v.bay?.id===bay.id && (v.phase==='approach'||v.phase==='fuel'||v.phase==='leave'&&Math.abs(v.car.progress-bay.progress)<8)); }
  availability(progress:number): {free:number;total:number;waiting:boolean;parkingFree:number;truckFree:number;repairFree:number}|undefined {
    if (this.stationId===undefined || this.localDistance(progress)<-200 || this.localDistance(progress)>320) return;
    return {free:this.bays.filter(b=>!this.reserved(b)&&!this.occupied(b)).length,total:this.bays.length,waiting:this.visitors.some(v=>v.phase==='waiting'),parkingFree:this.carParking.filter(b=>!this.occupied(b)).length,truckFree:this.truckParking.filter(b=>!this.occupied(b)).length,repairFree:this.repairBays.filter(b=>!this.occupied(b)).length};
  }
  reportContact(id:string):void { const v=this.visitors.find(v=>v.car.id===id); if(v) v.yieldTime=2; }
  private clearMerge(player:TrafficPlayer,motorway:readonly TrafficVehicle[]):boolean {
    const closeProgress=(p:number)=>this.localDistance(p)>MERGE_GATE-120 && this.localDistance(p)<MERGE_AT+35;
    return !(Math.abs(player.offset-this.worldOffset(LANE_WIDTH))<3.8 && closeProgress(player.progress)) &&
      !motorway.some(v=>v.direction===this.direction && (v.lane===0||v.change?.target===0) && closeProgress(v.progress));
  }
  /** Run exactly once per driving fixed step, never during pause. */
  step(player:TrafficPlayer,motorway:readonly TrafficVehicle[],canMerge:boolean,weatherRisk=0):TrafficVehicle[] {
    const id=Math.round((player.progress-FIRST_EXIT-200)/SERVICE_INTERVAL)+(this.direction===-1?.5:0);
    if(Math.abs(player.progress-stationStart(id))>1100) { this.stationId=undefined; this.visitors=[]; return []; }
    if(id!==this.stationId) this.load(id,player);
    this.updateShopVisitors(player);
    this.assignmentDelay=Math.max(0,this.assignmentDelay-STEP);
    this.visitDelay=Math.max(0,this.visitDelay-STEP);
    const merged:TrafficVehicle[]=[];
    const moving=this.visitors.some(v=>v.phase==='approach'||v.phase==='leave'||v.phase==='incoming'||v.phase==='visit-in'||v.phase==='visit-out');
    const waiting=this.visitors.find(v=>v.phase==='waiting');
    if(!moving && !(this.preferVisit && this.startVisit(player))) {
      const free=waiting && this.bays.find(b=>!this.reserved(b)&&!this.occupied(b)&&!bayNearPlayer(b,player));
      if(waiting && free && this.assignmentDelay<=0) { waiting.phase='approach'; waiting.bay=free; this.preferVisit=true; }
      else if(this.visitors.filter(v=>v.phase==='exit'||v.phase==='merge').length<2) {
        const done=this.visitors.find(v=>v.phase==='fuel'&&v.timer<=0);
        if(done) {done.phase='leave';this.preferVisit=true;}
        else if(this.startVisit(player)) this.preferVisit=false;
      }
    }
    if(this.visitors.some(v=>v.phase==='visit-in'||v.phase==='visit-out'))this.preferVisit=false;
    for(const v of this.visitors) {
      v.yieldTime=Math.max(0,v.yieldTime-STEP);
      if(v.phase==='visit-in'||v.phase==='visit-out'||v.phase==='visit-stay') {this.stepVisit(v,player,weatherRisk);continue;}
      if(v.phase==='fuel') { v.timer-=STEP; continue; }
      if(v.phase==='waiting') continue;
      const d=this.localDistance(v.car.progress);
      if(v.phase==='exit' && d>=MERGE_GATE-1e-7) {
        if(!canMerge||this.visitors.some(o=>o!==v&&o.phase==='merge')||!this.clearMerge(player,motorway)) continue;
        v.phase='merge';
      }
      const end=v.phase==='incoming'?WAIT_AT:v.phase==='approach'?this.localDistance(v.bay!.progress):v.phase==='leave'?224:v.phase==='exit'?MERGE_GATE:MERGE_AT;
      const cap=(v.phase==='incoming'&&d<80||v.phase==='exit'||v.phase==='merge'?10:3.8)*(1-.25*Math.max(0,Math.min(1,weatherRisk)));
      const target=v.phase==='merge'?cap:Math.min(cap,Math.sqrt(2*2*Math.max(0,end-d)));
      const speed=Math.min(target,v.car.speed+1.5*STEP);
      const next=Math.min(end,d+speed*STEP);
      const lateral=this.routeOffset(next,v.phase,v.bay);
      // Stop before the player's footprint or another visitor, including a car
      // which has entered an assigned bay before its AI visitor arrives.
      const before=Math.max(v.phase==='merge'?MERGE_GATE:v.phase==='exit'?224:v.phase==='leave'?this.localDistance(v.bay!.progress):v.phase==='approach'?WAIT_AT:-120,next-.05);
      const after=Math.min(end,next+.05);
      const yaw=after>before?-Math.atan2(roadX(this.progressAt(after),this.routeOffset(after,v.phase,v.bay))-roadX(this.progressAt(before),this.routeOffset(before,v.phase,v.bay)),this.direction*(after-before)):v.car.poseYaw;
      if(v.yieldTime>0||this.blocked(v,this.progressAt(next),lateral,yaw??0,player,speed)) {v.car={...v.car,speed:0,acceleration:0,braking:true};continue;}
      v.car={...v.car,progress:this.progressAt(next),offset:lateral,poseYaw:yaw,speed,acceleration:(speed-v.car.speed)/STEP,braking:speed<v.car.speed-.01};
      if(next>=end-1e-7) {
        if(v.phase==='incoming') v.phase='waiting';
        else if(v.phase==='approach') { v.phase='fuel'; v.timer=25+this.random()*35; v.car={...v.car,poseYaw:v.bay!.yaw}; }
        else if(v.phase==='leave') { v.phase='exit'; v.bay=undefined; this.assignmentDelay=12; }
        else if(v.phase==='merge') { merged.push({...v.car,poseYaw:undefined,offset:this.worldOffset(LANE_WIDTH),cooldown:4}); continue; }
        if(v.phase==='waiting'||v.phase==='fuel'||v.phase==='exit'&&next===MERGE_GATE) v.car={...v.car,speed:0,braking:true};
      }
    }
    this.visitors=this.visitors.filter(v=>!merged.some(m=>m.id===v.car.id));
    // Spawn arrivals outside the visible traffic window, never next to the player.
    if(this.visitors.filter(v=>!v.visit).length<MAX_FUEL_VISITORS && this.visitors.length<MAX_STATION_TRAFFIC && !this.visitors.some(v=>v.phase==='incoming'||v.phase==='waiting'||v.phase==='visit-in'||v.phase==='visit-out') && this.hiddenArrival(player)) this.visitors.push(this.create(-120,'incoming'));
    return merged;
  }
}
