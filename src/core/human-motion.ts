import {humanActivity,type HumanActivity,type HumanProfile} from './human-profile.ts';
import type {Pedestrian} from '../traffic/pedestrians.ts';
export const HUMAN_HEIGHT=1.76;
export const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
export const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const ease=(t:number)=>t*t*(3-2*t);
export interface HumanMotionState {
  x:number;progress:number;y:number;yaw:number;rawX:number;rawProgress:number;rawY:number;rawStride:number;
  phase:number;speed:number;slope:number;targetSpeed:number;targetSlope:number;sampleAt:number;seat:number;walk:number;time:number;lastFrame:number;
}
export interface GaitLeg {hipY:number;hipZ:number;kneeY:number;kneeZ:number;ankleY:number;ankleZ:number;footPitch:number}
export interface HumanPose {
  activity:HumanActivity;hip:number;hipZ:number;lean:number;sway:number;headYaw:number;headPitch:number;
  blink:number;mouth:number;left:GaitLeg;right:GaitLeg;armSwing:number;walk:number;seat:number;
  phone:number;gesture:number;breath:number;
}
export function newHumanMotion(p:Pedestrian,time:number,frame=0):HumanMotionState{
  return {x:p.x,progress:p.progress,y:p.y??0,yaw:p.yaw,rawX:p.x,rawProgress:p.progress,rawY:p.y??0,rawStride:p.stride,phase:0,speed:0,slope:0,targetSpeed:0,targetSlope:0,sampleAt:time,seat:p.seated?1:0,walk:p.moving?1:0,time,lastFrame:frame};
}
/** Use travelled distance rather than an arbitrary clock to drive leg cycles.
 * Real-time input is smoothed at the render boundary; attached occupants
 * follow their vehicle exactly, without treating its speed as walking. */
export function updateHumanMotion(s:HumanMotionState,p:Pedestrian,time:number,frame:number):HumanMotionState{
  const dt=Math.max(0,Math.min(.15,time-s.time)),distance=Math.hypot(p.x-s.rawX,p.progress-s.rawProgress),dy=(p.y??0)-s.rawY;
  if(time<s.time||time-s.time>1||(!p.attached&&distance>4))return newHumanMotion(p,time,frame);
  if(dt>0){
    const blend=1-Math.exp(-dt*12),localDistance=p.attached&&p.moving?Math.min(.4,Math.abs(p.stride-s.rawStride)):0,observed=p.attached?localDistance:distance;
    // Some sidewalk samples are held for 100 ms. Estimate velocity from the
    // interval between actual samples instead of clipping each 60 Hz spike.
    if(p.moving&&observed>.0005){
      s.targetSpeed=Math.min(4.5,observed/Math.max(.01,time-s.sampleAt));
      s.targetSlope=!p.attached&&distance>.005?Math.max(-1,Math.min(1,dy/distance)):0;s.sampleAt=time;
    }else if(!p.moving||time-s.sampleAt>.18){s.targetSpeed=0;s.targetSlope=0;s.sampleAt=time;}
    s.speed=mix(s.speed,s.targetSpeed,1-Math.exp(-dt*7));
    s.slope=mix(s.slope,s.targetSlope,blend);
    const previousX=s.x,previousP=s.progress;
    s.x=p.attached?p.x:mix(s.x,p.x,blend);s.progress=p.attached?p.progress:mix(s.progress,p.progress,blend);
    s.y=p.attached?p.y??0:mix(s.y,p.y??0,blend);
    s.yaw=p.attached?p.yaw:s.yaw+angleDelta(p.yaw,s.yaw)*Math.min(1,dt*9);
    const travelled=Math.hypot(s.x-previousX,s.progress-previousP);
    if(p.moving){const cycle=s.speed>2.2?1.72:Math.max(.85,Math.min(1.43,.88+s.speed*.28));s.phase=(s.phase+(p.attached?localDistance:travelled)/cycle)%1;}
    s.walk=mix(s.walk,p.moving?Math.min(1,Math.max(.3,s.speed/.65)):0,1-Math.exp(-dt*9));
    s.seat=mix(s.seat,p.seated?1:0,1-Math.exp(-dt*3.8));
  }else if(p.attached){s.x=p.x;s.progress=p.progress;s.y=p.y??0;s.yaw=p.yaw;}
  s.rawX=p.x;s.rawProgress=p.progress;s.rawY=p.y??0;s.rawStride=p.stride;s.time=time;s.lastFrame=frame;return s;
}
/** Two-bone analytical IK: solve the knee as the forward intersection of
 * the upper/lower leg circles. The stance ankle stays on the floor. */
export function solveLeg(hipY:number,hipZ:number,ankleY:number,ankleZ:number,footPitch=0):GaitLeg{
  const upper=.43,lower=.425,dy=ankleY-hipY,dz=ankleZ-hipZ,raw=Math.hypot(dy,dz)||.001,d=Math.min(raw,upper+lower-.0001),uy=dy/raw,uz=dz/raw;
  const a=(upper*upper-lower*lower+d*d)/(2*d),h=Math.sqrt(Math.max(0,upper*upper-a*a));
  return {hipY,hipZ,kneeY:hipY+uy*a-uz*h,kneeZ:hipZ+uz*a+uy*h,
    ankleY:hipY+uy*d,ankleZ:hipZ+uz*d,footPitch};
}
function foot(phase:number,walk:number,run:boolean,stairs:boolean){
  const u=((phase%1)+1)%1,stance=run?.48:.61,stride=(run?.53:.35)*walk;
  if(walk<.001)return {z:0,y:.078,pitch:0};
  if(u<stance){const f=u/stance;return {z:mix(-stride,stride,f),y:.078,pitch:.12*Math.max(0,1-f*4)*walk};}
  const f=(u-stance)/(1-stance);
  return {z:mix(stride,-stride,ease(f)),y:.078+Math.sin(Math.PI*f)*(stairs?.20:run?.20:.105)*walk,pitch:-.23*Math.sin(Math.PI*f)*walk};
}
export function humanPose(profile:HumanProfile,s:HumanMotionState,p:Pedestrian,time:number):HumanPose{
  const activity=p.talking&&!p.moving&&!p.boarding&&!p.seated?'talk':humanActivity(profile,time,p.moving,!!p.seated,s.slope,s.speed,!!p.boarding);
  const seat=clamp01(s.seat),walk=clamp01(s.walk)*(1-seat),run=activity==='run',stairs=activity==='stairs'||activity==='board'&&Math.abs(s.slope)>.08;
  const sitHeight=(p.seatHeight??.44)/Math.max(.75,profile.height/HUMAN_HEIGHT);
  const hip=mix(.91-Math.sin(s.phase*Math.PI*2)**2*.022*walk,sitHeight+.07,seat),hipZ=.036*seat;
  const leg=(phase:number)=>{
    const f=foot(phase,walk,run,stairs);
    return solveLeg(hip,hipZ,mix(f.y,.078,seat),mix(f.z,-.39,seat),f.pitch*(1-seat));
  };
  const t=time+profile.seed%863*.037,blinkPeriod=3.1+(profile.seed%17)*.13,bt=((t%blinkPeriod)+blinkPeriod)%blinkPeriod;
  const blink=Math.max(.035,1-Math.max(0,1-Math.abs(bt-.085)/.085));
  const idle=1-walk,phone=(!p.talking&&!p.listening&&(activity==='phone'||p.seated&&profile.seed%5===0&&t%23<9))?Math.min(1,Math.max(0,Math.sin((time+profile.seed%131)%27/12*Math.PI)*4)):0;
  const gesture=(p.talking||activity==='talk'&&!p.listening||p.seated&&profile.seed%7===0&&t%27>13&&t%27<18&&!p.listening)?(Math.sin(t*4)*.5+.5):0;
  return {activity,hip,hipZ,lean:walk*(run?.14:stairs?.10:.035)-seat*.045,sway:Math.sin(s.phase*2*Math.PI)*.035*walk,
    headYaw:p.conversationYaw===undefined?Math.sin(t*.49)*.13*idle+gesture*.15:Math.max(-.95,Math.min(.95,angleDelta(p.conversationYaw,s.yaw))),headPitch:phone*.24+Math.sin(t*.72)*.045,
    blink,mouth:(p.talking||activity==='talk'&&!p.listening)?.008+.014*(.5+.5*Math.sin(t*13)):0,left:leg(s.phase),right:leg(s.phase+.5),
    armSwing:Math.sin(s.phase*2*Math.PI)*walk*(run?.72:.40),walk,seat,phone,gesture,breath:Math.sin(t*2.15)*.003};
}
