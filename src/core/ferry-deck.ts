import type {TravelPose} from './travel-network.ts';
import type {StationWalkPose} from './station-walking.ts';
export interface DeckState {along:number;across:number;yaw:number;speed:number}
export interface DeckInput {throttle:number;brake:number;steer:number;gear:string;running:boolean;parkingBrake:boolean}
export function initialDeckState():DeckState{return {along:4,across:0,yaw:0,speed:0};}
const bound=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
/** Kinematic tyres on a moving, bounded deck. Account for the rotated car
 * footprint before accepting motion; do not allow driving through the rails. */
export function driveDeck(state:DeckState,input:DeckInput,docked:boolean,dt:number):DeckState{
 const s={...state};if(!docked||!Number.isFinite(dt)||dt<=0){s.speed=0;return s;}dt=Math.min(.1,dt);
 const direction=input.gear==='D'?1:input.gear==='R'?-1:0;
 const target=input.running&&!input.parkingBrake&&input.brake<.15?direction*bound(input.throttle,0,1)*2:0;
 s.speed+=bound(target-s.speed,-dt*3.2,dt*3.2);
 const yaw=s.yaw-bound(input.steer,-1,1)*s.speed*dt/2.4;
 const across=s.across-Math.sin(yaw)*s.speed*dt,along=s.along+Math.cos(yaw)*s.speed*dt;
 const xExtent=Math.abs(Math.cos(yaw))*.9+Math.abs(Math.sin(yaw))*1.9;
 const pExtent=Math.abs(Math.sin(yaw))*.9+Math.abs(Math.cos(yaw))*1.9;
 if(Math.abs(across)+xExtent>3.1||along+pExtent>10.9||along-pExtent< -8.7){s.speed=0;return s;}
 s.across=across;s.along=along;s.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));return s;
}
export function deckWorldPose(ship:TravelPose,state:DeckState):StationWalkPose{
 return {x:ship.x-Math.sin(ship.yaw)*state.along+Math.cos(ship.yaw)*state.across,
  progress:ship.progress+Math.cos(ship.yaw)*state.along+Math.sin(ship.yaw)*state.across,
  y:4,yaw:ship.yaw+state.yaw,pitch:0};
}
export function rampStep(fraction:number,distance:number,input:DeckInput,dt:number){
 const working=input.running&&!input.parkingBrake&&input.gear==='D'&&input.brake<.15;
 return bound(fraction+(working?Math.min(1,Math.max(0,input.throttle))*3.5*Math.min(.1,Math.max(0,dt))/Math.max(1,distance):0),0,1);
}
