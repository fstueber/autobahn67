import { STEP, LANE_WIDTH, roadOffset } from '../core/driving.ts';
import { roadX } from '../core/guardrails.ts';
import { FIRST_EXIT, SERVICE_INTERVAL, junction, serviceSection } from '../core/road-network.ts';
import { serviceArea, type FuelBay } from '../core/service-area.ts';
import { seededRandom } from '../core/scenery.ts';
import type { TrafficPlayer, TrafficVehicle } from './traffic.ts';

export const MAX_STATION_TRAFFIC = 8;
const WAIT_AT = 112, MERGE_GATE = 475, MERGE_AT = 520;
const PROFILE = { desiredSpeed: 85/3.6, acceleration: 1.4, comfortableBraking: 2, headway: 1.8, minimumGap: 2, emergencyBraking: 7 };
type Phase = 'incoming' | 'waiting' | 'approach' | 'fuel' | 'leave' | 'exit' | 'merge';
interface Visitor { car: TrafficVehicle; phase: Phase; bay?: FuelBay; timer: number; yieldTime: number }
const smooth = (t: number) => { const x = Math.max(0, Math.min(1,t)); return x*x*(3-2*x); };
const blend = (a:number,b:number,d:number,from:number,to:number) => a+(b-a)*smooth((d-from)/(to-from));
const offsetOf = (b: FuelBay) => roadOffset(b.x,b.progress);
const bayNearPlayer = (bay: FuelBay, player: TrafficPlayer) => Math.abs(bay.progress-player.progress)<5.5 && Math.abs(offsetOf(bay)-player.offset)<3;

/** Station-local route in road coordinates. Two bypass aisles avoid the pump islands,
 * occupied neighbouring bays, the shop and the workshop. */
export function stationOffset(start: number, d: number, phase: Phase, bay?: FuelBay): number {
  if (phase==='incoming') return d<0 ? serviceSection(start+d)!.center : blend(30,35,d,92,WAIT_AT);
  if (phase==='waiting') return 35;
  if (phase==='exit' || phase==='merge') {
    const center=serviceSection(start+Math.min(d,MERGE_AT))!.center;
    return d<=MERGE_GATE ? center : blend(center,LANE_WIDTH,d,MERGE_GATE,MERGE_AT);
  }
  if (!bay) throw new Error('Missing station bay');
  const target=offsetOf(bay), bd=bay.progress-start, aisle=target<49?39.5:57.8;
  if (phase==='fuel') return target;
  if (phase==='approach') return d<128 ? blend(35,aisle,d,WAIT_AT,128) : blend(aisle,target,d,bd-10,bd);
  return d<194 ? blend(target,aisle,d,bd,bd+10) : blend(aisle,30,d,194,224);
}

/** Deterministic, bounded local visitors. One manoeuvre in the pump area at a
 * time, one waiting position, and at most two vehicles on the exit ramp.
 * The motorway simulation remains authoritative after a safe merge. */
export class StationTraffic {
  private visitors: Visitor[] = [];
  private stationId: number | undefined;
  private start = 0;
  private bays: FuelBay[] = [];
  private serial = 0;
  private assignmentDelay = 0;
  private random = seededRandom(0);
  private readonly seed: number;
  constructor(seed = 2026) { this.seed=seed; }
  get merging(): TrafficVehicle[] { return this.visitors.filter(v=>v.phase==='merge').map(v=>v.car); }
  get vehicles(): TrafficVehicle[] { return this.visitors.map(v=>v.car); }
  private create(d:number, phase:Phase, bay?:FuelBay):Visitor {
    const offset=stationOffset(this.start,d,phase,bay);
    const progress=this.start+d;
    const car:TrafficVehicle={id:`station:${this.stationId}:${this.serial++}`,kind:this.random()<.5?'hatchback':'sedan',direction:1,lane:0,progress,offset,speed:0,color:[0xa62b30,0x315b91,0xb9c1c8,0x29313b,0xeeeeea,0x426b58][Math.floor(this.random()*6)],profile:PROFILE,acceleration:0,braking:false,poseYaw:bay?.yaw};
    return {car,phase,bay,timer:30+this.random()*45,yieldTime:0};
  }
  private load(id:number,player:TrafficPlayer):void {
    this.stationId=id; this.start=junction(id).serviceStart; this.bays=serviceArea(id).bays;
    this.random=seededRandom(this.seed^Math.imul(id+1,0x9e3779b1));
    this.visitors=[]; this.assignmentDelay=0;
    const count=4+Math.floor(this.random()*3);
    const candidates=this.bays.map(b=>({b,key:this.random()})).sort((a,b)=>a.key-b.key).map(v=>v.b);
    for (const b of candidates.slice(0,count)) if (!bayNearPlayer(b,player)) this.visitors.push(this.create(b.progress-this.start,'fuel',b));
    if (Math.abs(player.progress-this.start-WAIT_AT)>6 || Math.abs(player.offset-35)>3) this.visitors.push(this.create(WAIT_AT,'waiting'));
  }
  /** Reservations prevent double assignment. Physical occupation additionally
   * protects a driver who gets to a reserved bay before its AI visitor. */
  occupied(bay:FuelBay):boolean {
    return this.visitors.some(v=>Math.abs(v.car.progress-bay.progress)<4.5 && Math.abs(v.car.offset-offsetOf(bay))<2.2);
  }
  reserved(bay:FuelBay):boolean { return this.visitors.some(v=>v.bay?.id===bay.id && (v.phase==='approach'||v.phase==='fuel'||v.phase==='leave'&&Math.abs(v.car.progress-bay.progress)<8)); }
  availability(progress:number): {free:number;total:number;waiting:boolean}|undefined {
    if (this.stationId===undefined || progress<this.start-200 || progress>this.start+320) return;
    return {free:this.bays.filter(b=>!this.reserved(b)&&!this.occupied(b)).length,total:this.bays.length,waiting:this.visitors.some(v=>v.phase==='waiting')};
  }
  reportContact(id:string):void { const v=this.visitors.find(v=>v.car.id===id); if(v) v.yieldTime=2; }
  private clearMerge(player:TrafficPlayer,motorway:readonly TrafficVehicle[]):boolean {
    const gate=this.start+MERGE_GATE;
    const close=(p:number,o:number)=>Math.abs(o-LANE_WIDTH)<3.8 && p>gate-120 && p< this.start+MERGE_AT+35;
    return !close(player.progress,player.offset) && !motorway.some(v=>v.direction===1 && (v.lane===0||v.change?.target===0) && v.progress>gate-120 && v.progress<this.start+MERGE_AT+35);
  }
  /** Run exactly once per driving fixed step, never during pause. */
  step(player:TrafficPlayer,motorway:readonly TrafficVehicle[],canMerge:boolean,weatherRisk=0):TrafficVehicle[] {
    const id=Math.round((player.progress-FIRST_EXIT-200)/SERVICE_INTERVAL);
    if(Math.abs(player.progress-junction(id).serviceStart)>1100) { this.stationId=undefined; this.visitors=[]; return []; }
    if(id!==this.stationId) this.load(id,player);
    this.assignmentDelay=Math.max(0,this.assignmentDelay-STEP);
    const merged:TrafficVehicle[]=[];
    const moving=this.visitors.some(v=>v.phase==='approach'||v.phase==='leave');
    const waiting=this.visitors.find(v=>v.phase==='waiting');
    if(!moving) {
      const free=waiting && this.bays.find(b=>!this.reserved(b)&&!this.occupied(b)&&!bayNearPlayer(b,player));
      if(waiting && free && this.assignmentDelay<=0) { waiting.phase='approach'; waiting.bay=free; }
      else if(this.visitors.filter(v=>v.phase==='exit'||v.phase==='merge').length<2) {
        const done=this.visitors.find(v=>v.phase==='fuel'&&v.timer<=0);
        if(done) done.phase='leave';
      }
    }
    for(const v of this.visitors) {
      v.yieldTime=Math.max(0,v.yieldTime-STEP);
      if(v.phase==='fuel') { v.timer-=STEP; continue; }
      if(v.phase==='waiting') continue;
      const d=v.car.progress-this.start;
      if(v.phase==='exit' && d>=MERGE_GATE-1e-7) {
        if(!canMerge||this.visitors.some(o=>o!==v&&o.phase==='merge')||!this.clearMerge(player,motorway)) continue;
        v.phase='merge';
      }
      const end=v.phase==='incoming'?WAIT_AT:v.phase==='approach'?v.bay!.progress-this.start:v.phase==='leave'?224:v.phase==='exit'?MERGE_GATE:MERGE_AT;
      const cap=(v.phase==='incoming'&&d<80||v.phase==='exit'||v.phase==='merge'?10:3.8)*(1-.25*Math.max(0,Math.min(1,weatherRisk)));
      const target=v.phase==='merge'?cap:Math.min(cap,Math.sqrt(2*2*Math.max(0,end-d)));
      const speed=Math.min(target,v.car.speed+1.5*STEP);
      const next=Math.min(end,d+speed*STEP);
      const lateral=stationOffset(this.start,next,v.phase,v.bay);
      // Stop before the player's footprint or another visitor, including a car
      // which has entered an assigned bay before its AI visitor arrives.
      const blocked=(p:number,o:number)=>Math.abs(p-(this.start+next))<5.5+speed*.6 && Math.abs(o-lateral)<2.9;
      if(v.yieldTime>0||blocked(player.progress,player.offset)||this.visitors.some(o=>o!==v&&blocked(o.car.progress,o.car.offset))) {
        v.car={...v.car,speed:0,acceleration:-v.car.speed/STEP,braking:true}; continue;
      }
      const before=Math.max(v.phase==='merge'?MERGE_GATE:v.phase==='exit'?224:v.phase==='leave'?v.bay!.progress-this.start:v.phase==='approach'?WAIT_AT:-120,next-.05);
      const after=Math.min(end,next+.05);
      const yaw=after>before?-Math.atan2(roadX(this.start+after,stationOffset(this.start,after,v.phase,v.bay))-roadX(this.start+before,stationOffset(this.start,before,v.phase,v.bay)),after-before):v.car.poseYaw;
      v.car={...v.car,progress:this.start+next,offset:lateral,poseYaw:yaw,speed,acceleration:(speed-v.car.speed)/STEP,braking:speed<v.car.speed-.01};
      if(next>=end-1e-7) {
        if(v.phase==='incoming') v.phase='waiting';
        else if(v.phase==='approach') { v.phase='fuel'; v.timer=25+this.random()*35; v.car={...v.car,poseYaw:v.bay!.yaw}; }
        else if(v.phase==='leave') { v.phase='exit'; v.bay=undefined; this.assignmentDelay=12; }
        else if(v.phase==='merge') { merged.push({...v.car,poseYaw:undefined,offset:LANE_WIDTH,cooldown:4}); continue; }
        if(v.phase==='waiting'||v.phase==='fuel'||v.phase==='exit'&&next===MERGE_GATE) v.car={...v.car,speed:0,braking:true};
      }
    }
    this.visitors=this.visitors.filter(v=>!merged.some(m=>m.id===v.car.id));
    // Spawn arrivals outside the visible traffic window, never next to the player.
    const spawn=this.start-120;
    if(this.visitors.length<MAX_STATION_TRAFFIC && !this.visitors.some(v=>v.phase==='incoming'||v.phase==='waiting') && (spawn<player.progress-240||spawn>player.progress+860)) this.visitors.push(this.create(-120,'incoming'));
    return merged;
  }
}
