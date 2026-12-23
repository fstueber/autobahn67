import { city,cityBounds,cityGridColumns,CITY_TRAM_OFFSET,CITY_METRO_OFFSET,cityRegionName,cityRoadClearance,type City } from './city.ts';
import { cityStation, type StationSurface } from './city-station.ts';
import type { RailLine,RailPose } from './rail-operator.ts';
import type { RuralBox } from './rural-road.ts';

export type UrbanKind='tram'|'metro';
export interface UrbanRailPose extends RailPose {stoppedAt?:number;departure:number}
export function urbanRailLine(c:City,kind:UrbanKind):RailLine{
 const s=cityStation(c),hub=(s.left+s.right)/2,grid=cityGridColumns(c);
 const outer=c.side===1?grid.at(-1)!-60:grid[0]+60;
 const midpoints=grid.slice(1).map((x,i)=>(x+grid[i])/2).filter(x=>c.side*(x-hub)>55);
 const names=kind==='tram'?['Hbf','Rathaus','Einkaufsviertel','Wohnpark','Stadtgrenze']:['Hbf','Zentrum','Messe','Universität','Stadtgrenze'];
 const stops=names.map((name,i)=>({name:`${cityRegionName(c.id,c.side)} ${name}`,x:i===0?hub:[...midpoints].sort((a,b)=>Math.abs(a-(hub+(outer-hub)*i/(names.length-1)))-Math.abs(b-(hub+(outer-hub)*i/(names.length-1))))[0]}));
 return {id:`${kind}:${c.id}:${c.side}`,kind,cityId:c.id,side:c.side,track:1,progress:c.progress+(kind==='tram'?CITY_TRAM_OFFSET:CITY_METRO_OFFSET),y:kind==='tram'?6.6:-6.2,length:kind==='tram'?32:48,limit:kind==='tram'?50:70,stops};
}
export function urbanRailLines(c:City):RailLine[]{return [urbanRailLine(c,'tram'),urbanRailLine(c,'metro')];}
export const URBAN_DWELL=14;
function legDuration(line:RailLine,a:number,b:number){return Math.max(12,Math.abs(line.stops[b].x-line.stops[a].x)/(line.limit/3.6)*1.6);}
export function urbanRailPose(line:RailLine,time:number):UrbanRailPose{
 const n=line.stops.length,order=[...Array.from({length:n},(_,i)=>i),...Array.from({length:n-2},(_,i)=>n-2-i)];
 const cycle=order.reduce((sum,i,j)=>sum+URBAN_DWELL+legDuration(line,i,order[(j+1)%order.length]),0);
 let t=((time+(line.side===1?18:0)+(line.kind==='metro'?30:0))%cycle+cycle)%cycle;
 for(let j=0;j<order.length;j++){
  const i=order[j],next=order[(j+1)%order.length],a=line.stops[i],b=line.stops[next],duration=legDuration(line,i,next),direction=b.x>a.x?1:-1;
  if(t<URBAN_DWELL)return {x:a.x,progress:line.progress,y:line.y,yaw:-direction*Math.PI/2,direction,length:line.length,doors:Math.max(0,Math.min(1,(t-.4)/1.1,(URBAN_DWELL-.4-t)/1.1)),stoppedAt:i,departure:URBAN_DWELL-t};
  t-=URBAN_DWELL;
  if(t<duration){const u=t/duration,f=u*u*(3-2*u);return {x:a.x+(b.x-a.x)*f,progress:line.progress,y:line.y,yaw:-direction*Math.PI/2,direction,length:line.length,doors:0,departure:0};}
  t-=duration;
 }
 throw new Error('Invalid urban service phase');
}
export const urbanFloor=(line:RailLine)=>line.y-1.3;
export const urbanAccess=(line:RailLine,i:number)=>({x:line.stops[i].x+8,progress:line.progress+4.5});
export function urbanPlatformSurfaces(line:RailLine):StationSurface[]{
 return line.stops.map(s=>({left:s.x-line.length/2-5,right:s.x+line.length/2+5,from:line.progress+1.85,to:line.progress+5.7,h0:urbanFloor(line),h1:urbanFloor(line),axis:'x',level:0,kind:'platform'}));
}
export function urbanRailBoxes(c:City,kind:UrbanKind):RuralBox[]{
 const line=urbanRailLine(c,kind),floor=urbanFloor(line),a=Math.min(line.stops[0].x,line.stops.at(-1)!.x)-line.length/2-7,b=Math.max(line.stops[0].x,line.stops.at(-1)!.x)+line.length/2+7,m=(a+b)/2,w=b-a,p=line.progress,out:RuralBox[]=[];
 const add=(name:string,x:number,progress:number,y:number,width:number,height:number,length:number,color:number,solid=false)=>out.push({id:`${line.id}:${name}:${out.length}`,x,progress,y,width,height,length,color,solid,yaw:0});
 add('deck',m,p,floor-.22,w,.44,3.8,0x85939c);
 for(const d of [-1,1])add('rail',m,p+d*.72,floor+.045,w,.09,.085,0x434e56);
 if(kind==='tram'){
  for(let x=a+10;x<b-8;x+=28)if(!cityRoadClearance(p,x-2,2)&&!cityRoadClearance(p,x+2,2))add('pier',x,p,(floor-.5)/2,1.4,floor-.5,1.4,0x9ca6aa,true);
 }else{
  add('tunnel-floor',m,p+1,floor-.55,w,.5,11,0x687078);
  add('ceiling',m,p+1,floor+4.25,w,.55,11,0x6d7880);
  for(const d of [-1,1])add('tunnel-wall',m,p+1+d*5.5,floor+1.95,w,4.4,.4,0x7d8b91);
  for(let x=a+5;x<b;x+=18)add('tunnel-light',x,p,floor+3.9,3,.13,.3,0xe7f9ff);
 }
 for(const [i,s] of line.stops.entries()){
  const access=urbanAccess(line,i);
  add('platform',s.x,p+3.775,floor-.14,line.length+10,.28,3.85,0xb7c2c7);
  add('edge',s.x,p+2.04,floor+.015,line.length+10,.03,.18,0xecc75e);
  if(kind==='tram'){
   add('platform-support',s.x,p+4,(floor-.28)/2,1.7,floor-.28,1.6,0x9ca6aa,true);
   add('canopy',s.x,p+4,floor+3.4,line.length+5,.22,3.8,0x7093a3);
   for(const d of [-1,1])add('canopy-post',s.x+d*(line.length/2-2),p+5.15,floor+1.6,.24,3.2,.24,0x768c98);
  }
  // Railway lift cabin marker at ground; its opening faces the platform.
  add('lift',access.x,access.progress+.9,1.5,2.4,3,.28,kind==='tram'?0xb57731:0x366b94,true);
  add('lift-roof',access.x,access.progress,3.1,2.8,.22,2.3,0x798994);
  add('stop-board',s.x,p+5.35,floor+2.3,5,.9,.16,0x233d51);
 }
 return out;
}
