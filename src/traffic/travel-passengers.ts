import {travelRoutesNear,travelPose,type TravelDriver,type TravelPose,type TravelRoute} from '../core/travel-network.ts';
import type {Pedestrian} from './pedestrians.ts';
const COLORS=[0x426b86,0xb17b50,0x547b62,0x85698c,0x9b655b];
/** Nearest real side door to the access point, with the same yaw as the cabin. */
export function passengerDoor(r:TravelRoute,p:TravelPose,access:{x:number;progress:number}){
 const doors=r.kind==='taxi'?[0]:[-r.length*.28,r.length*.25];let best={x:p.x,progress:p.progress},distance=Infinity;
 for(const a of doors)for(const d of [-1,1]){
  const side=d*r.width/2,x=p.x+Math.cos(p.yaw)*side+Math.sin(p.yaw)*a,progress=p.progress+Math.sin(p.yaw)*side-Math.cos(p.yaw)*a,q=Math.hypot(access.x-x,access.progress-progress);
  if(q<distance){best={x,progress};distance=q;}
 }
 return best;
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
/** One continuous exchange per stop visit — no looping figures teleport back
 * into the queue while the same vehicle is waiting. */
export function travelPassengers(progress:number,x:number,time:number,driver?:TravelDriver):Pedestrian[]{
 const people:Pedestrian[]=[];
 for(const r of travelRoutesNear(progress)){
  const manual=driver?.route.id===r.id,pose=manual?driver.pose:travelPose(r,time);
  for(const [i,s] of r.stops.entries()){
   const a=s.access;if(Math.hypot(a.x-x,a.progress-progress)>100)continue;
   const stopped=pose.stop===i,open=stopped&&pose.doors>.15,elapsed=stopped?(manual?driver.dwell:Math.max(0,r.dwell-pose.seconds-1.6)):0;
   const door=passengerDoor(r,pose,a),floor=r.kind==='metro-cross'?s.y:a.y;
   for(let j=0;j<4;j++){
    const waitX=a.x+(j-1.5)*.8,waitP=a.progress+2.7+j*.32;
    if(stopped&&elapsed>0&&j<3){
     const duration=Math.max(2.4,Math.min(6.5,Math.hypot(waitX-door.x,waitP-door.progress)/1.6));
     const begin=2.2+j*1.65,f=clamp((elapsed-begin)/duration);
     if(f>=1)continue;
     // During gangway boarding, interpolate to the side door rather than the centre of the vehicle.
     if(open||f>0){people.push({id:`${r.id}:stop:${i}:${j}`,x:waitX+(door.x-waitX)*f,progress:waitP+(door.progress-waitP)*f,y:floor+(r.kind==='ferry'?1.1:r.kind==='airplane'?.85:.22)*f,yaw:-Math.atan2(door.x-waitX,door.progress-waitP),moving:f>0,boarding:f>0,stride:f*duration*1.6,color:COLORS[j],luggage:r.kind==='airplane'||r.kind==='regional-rail'||j===3});continue;}
    }
    people.push({id:`${r.id}:stop:${i}:${j}`,x:waitX,progress:waitP,y:floor,yaw:0,moving:false,stride:0,color:COLORS[j],luggage:r.kind==='airplane'||r.kind==='regional-rail'||j===3});
   }
   if(open&&elapsed>0)for(let j=0;j<2;j++){
    const f=clamp((elapsed-j*1.5)/6);if(elapsed<j*1.5||f===1)continue;
    people.push({id:`${r.id}:exit:${i}:${j}`,x:door.x+(a.x-door.x)*f,progress:door.progress+(a.progress-4-j-door.progress)*f,y:floor+(r.kind==='ferry'?1.1:r.kind==='airplane'?.85:.22)*(1-f),yaw:-Math.atan2(a.x-door.x,a.progress-4-door.progress),moving:true,boarding:true,stride:f*7,color:COLORS[4-j],luggage:j===1});
   }
  }
 }
 return people.sort((a,b)=>Math.hypot(a.x-x,a.progress-progress)-Math.hypot(b.x-x,b.progress-progress)).slice(0,32);
}
