import {citiesNear,cityGridColumns,cityGridRows,cityBoxes,cityRoad,CITY_HALF,type City} from '../core/city.ts';
import type {Pedestrian} from './pedestrians.ts';
const colors=[0x475f78,0xa36853,0x657853,0x825c73,0xafa38c,0x34565c];
export function pedestrianSchedule(seed:number,minute:number){
 const hour=((minute%1440+1440)%1440)/60,worker=Math.abs(seed)%4!==0;
 const start=7+(Math.abs(seed)%7)/6,end=16+(Math.abs(seed)%8)/5;
 const purpose=worker&&hour>=start&&hour<start+1.5?'work':worker&&hour>=end&&hour<end+1.5?'home':hour>=10&&hour<20?(Math.abs(seed)%3===0?'shopping':Math.abs(seed)%5===0?'transit':'leisure'):'home';
 const active=hour>=6&&hour<23&&(purpose==='work'||purpose==='home'&&hour>=16&&hour<21||Math.abs(seed)%3===0);
 return {purpose,active,direction:purpose==='home'?-1:1,pace:(purpose==='work'||purpose==='transit')&&Math.abs(seed)%11===0?2.45:purpose==='work'?1.3:purpose==='leisure'?.85:1.05};
}
interface Point {x:number;progress:number}
interface WalkRoute {id:string;seed:number;path:Point[];lengths:number[];distance:number}
const routes=new WeakMap<City,WalkRoute[]>();
/** The sidewalk loop belongs to a single block; people reach a destination,
 * pause and return without jumping across a live intersection. */
function cityWalkRoutes(c:City):WalkRoute[]{
 const cached=routes.get(c);if(cached)return cached;
 const cols=cityGridColumns(c),rows=cityGridRows(c),result:WalkRoute[]=[];
 for(let i=0;i<cols.length-1;i++)for(let j=0;j<rows.length-1;j++){
  const left=cols[i]+6.65,right=cols[i+1]-6.65,from=rows[j]+(rows[j]===c.progress?10.15:6.65),to=rows[j+1]-(rows[j+1]===c.progress?10.15:6.65);
  const points=[{x:left,progress:from},{x:right,progress:from},{x:right,progress:to},{x:left,progress:to}];
  for(let n=0;n<4;n++){
   const a=points[n],b=points[(n+1)%4],q=points[(n+2)%4],seed=(c.id*971+c.side*43+i*107+j*71+n*19);
   const midpoint={x:(b.x+q.x)/2,progress:(b.progress+q.progress)/2};
   const path=[{x:a.x+(b.x-a.x)*.18,progress:a.progress+(b.progress-a.progress)*.18},b,midpoint];
   const lengths=path.slice(1).map((v,k)=>Math.hypot(v.x-path[k].x,v.progress-path[k].progress));
   result.push({id:`sidewalk:${c.id}:${c.side}:${i}:${j}:${n}`,seed,path,lengths,distance:lengths.reduce((x,v)=>x+v,0)});
  }
 }
 routes.set(c,result);return result;
}
export function localCommuterPose(path:Point[],lengths:number[],distance:number,time:number,pace:number,seed:number){
 const leg=distance/pace,wait=18+(Math.abs(seed)%9),cycle=2*(leg+wait);
 const t=((time+seed*1.73)%cycle+cycle)%cycle;
 const forward=t<leg+wait,elapsed=forward?t:t-leg-wait,moving=elapsed<leg;
 let at=forward?Math.min(distance,elapsed*pace):Math.max(0,distance-elapsed*pace),i=0;
 while(i<lengths.length-1&&at>lengths[i])at-=lengths[i++];
 const a=path[i],b=path[i+1],f=lengths[i]?at/lengths[i]:0;
 return {x:a.x+(b.x-a.x)*f,progress:a.progress+(b.progress-a.progress)*f,yaw:-Math.atan2(b.x-a.x,b.progress-a.progress)+(forward?0:Math.PI),moving,stride:(forward?t:elapsed)*pace};
}
export function sidewalkPeople(progress:number,x:number,time:number,limit=24,minute=720):Pedestrian[]{
 const people:Pedestrian[]=[];
 for(const c of citiesNear(progress-90,progress+90)){
  const boxes=cityBoxes(c);
  for(const r of cityWalkRoutes(c)){
   if(!r.path.some(v=>Math.abs(v.x-x)<210&&Math.abs(v.progress-progress)<210))continue;
   const a=pedestrianSchedule(r.seed,minute);if(!a.active&&Math.abs(r.seed)%6!==0)continue;
   const p=localCommuterPose(r.path,r.lengths,r.distance,time,a.pace,r.seed);
   if(Math.hypot(p.x-x,p.progress-progress)>90||cityRoad(p.progress,p.x)||boxes.some(b=>b.solid&&b.y-b.height/2<1.8&&b.y+b.height/2>0&&Math.abs(b.x-p.x)<b.width/2+.5&&Math.abs(b.progress-p.progress)<b.length/2+.5))continue;
   people.push({id:r.id,...p,y:.03,color:colors[Math.abs(r.seed)%colors.length],luggage:a.purpose==='work'||a.purpose==='transit',bag:a.purpose==='shopping',purpose:a.purpose});
  }
 }
 return people.sort((a,b)=>Math.hypot(a.x-x,a.progress-progress)-Math.hypot(b.x-x,b.progress-progress)).slice(0,limit);
}
