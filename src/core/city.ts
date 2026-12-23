import { roadCenter, roadSlope } from './driving.ts';
import { RURAL_FIRST_EXIT, RURAL_INTERVAL, RURAL_RAMP, type RuralBox } from './rural-road.ts';
import { seededRandom } from './scenery.ts';
import {hotelParts,HOTEL_STOREY,HOTEL_LEVELS} from './city-interior.ts';

// Fixed world-space city grid: the motorway can curve independently of the city.
export const CITY_HALF = 5;
export const CITY_STOP_LINE = CITY_HALF+1.1;
export const CITY_COLUMNS = [360, 480, 600, 720] as const;
export const CITY_ROWS = [-120, 0, 120] as const;
export const CITY_GROUND_HALF = 2800;
export const CITY_GRID_OUTER=1920;
export const CITY_GRID_DEPTH=720;
export const CITY_TRAM_OFFSET=24;
export const CITY_METRO_OFFSET=46;
const FIRST = RURAL_FIRST_EXIT + RURAL_RAMP;
export function cityRegionName(id:number,side:-1|1){return id===0?(side===1?'Oststadt':'Weststadt'):id===1?(side===1?'Nordstadt':'Hafenstadt'):id===-1?(side===1?'Südstadt':'Waldstadt'):`${side===1?'Neustadt':'Talstadt'} ${id<0?'S':'N'}${Math.abs(id)}`;}
export interface City { id:number; side:-1|1; progress:number; columns:number[]; rows:number[] }
export interface CityStreet { axis:'x'|'progress'; fixed:number; from:number; to:number; crossings:number[] }
const cityCache=new Map<string,City>();
export function city(id:number,side:-1|1):City {
  const key=id+':'+side,existing=cityCache.get(key);if(existing)return existing;
  const progress=FIRST+id*RURAL_INTERVAL, center=roadCenter(progress), scale=Math.hypot(1,roadSlope(progress));
  const result={id,side,progress,columns:CITY_COLUMNS.map(o=>center+side*o*scale).sort((a,b)=>a-b),rows:CITY_ROWS.map(o=>progress+o)};
  if(cityCache.size>=24)cityCache.delete(cityCache.keys().next().value!);cityCache.set(key,result);return result;
}
const columnCache=new WeakMap<City,number[]>(),rowCache=new WeakMap<City,number[]>();
export function cityGridColumns(c:City):number[]{
  const cached=columnCache.get(c);if(cached)return cached;
  const center=roadCenter(c.progress),scale=Math.hypot(1,roadSlope(c.progress));
  const out=Array.from({length:1+(CITY_GRID_OUTER-360)/120},(_,i)=>center+c.side*(360+i*120)*scale).sort((a,b)=>a-b);columnCache.set(c,out);return out;
}
export function cityGridRows(c:City):number[]{
  const cached=rowCache.get(c);if(cached)return cached;const out=Array.from({length:1+2*CITY_GRID_DEPTH/120},(_,i)=>c.progress-CITY_GRID_DEPTH+i*120);rowCache.set(c,out);return out;
}
export function citiesNear(from:number,to:number):City[] {
  const out:City[]=[];
  if(!Number.isFinite(from)||!Number.isFinite(to)||from>to)return out;
  for(let id=Math.ceil((from-FIRST-CITY_GRID_DEPTH-10)/RURAL_INTERVAL);id<=Math.floor((to-FIRST+CITY_GRID_DEPTH+10)/RURAL_INTERVAL);id++)for(const side of [-1,1] as const)out.push(city(id,side));
  return out;
}
export function cityBounds(c:City){const cols=cityGridColumns(c);return {left:cols[0]-CITY_HALF,right:cols.at(-1)!+CITY_HALF,from:c.progress-CITY_GRID_DEPTH-CITY_HALF,to:c.progress+CITY_GRID_DEPTH+CITY_HALF};}
export function cityAt(p:number,x:number,margin=0):City|undefined {
  const id=Math.round((p-FIRST)/RURAL_INTERVAL);
  if(!Number.isFinite(p)||!Number.isFinite(x)||Math.abs(p-(FIRST+id*RURAL_INTERVAL))>CITY_GRID_DEPTH+CITY_HALF+margin)return;
  for(const side of [-1,1] as const){const c=city(id,side),b=cityBounds(c);if(x>=b.left-margin&&x<=b.right+margin&&p>=b.from-margin&&p<=b.to+margin)return c;}
}
export function coreCityStreets(c:City):CityStreet[] {
  return [...c.rows.map(fixed=>({axis:'x' as const,fixed,from:c.columns[0]-CITY_HALF,to:c.columns.at(-1)!+CITY_HALF,crossings:c.columns})),...c.columns.map(fixed=>({axis:'progress' as const,fixed,from:c.rows[0]-CITY_HALF,to:c.rows.at(-1)!+CITY_HALF,crossings:c.rows}))];
}
const streetCache=new WeakMap<City,CityStreet[]>();
export function cityStreets(c:City):CityStreet[] {
  const cached=streetCache.get(c);if(cached)return cached;
  const cols=cityGridColumns(c),rows=cityGridRows(c);const out=[...rows.map(fixed=>({axis:'x' as const,fixed,from:cols[0]-CITY_HALF,to:cols.at(-1)!+CITY_HALF,crossings:cols})),...cols.map(fixed=>({axis:'progress' as const,fixed,from:rows[0]-CITY_HALF,to:rows.at(-1)!+CITY_HALF,crossings:rows}))];streetCache.set(c,out);return out;
}
export function cityApproachExists(c:City,s:CityStreet,cross:number,d:1|-1):boolean {
  const t=cross-d*CITY_STOP_LINE;
  return t>=s.from&&t<=s.to || s.axis==='x'&&s.fixed===c.progress&&d===c.side&&cross===(c.side===1?c.columns[0]:c.columns.at(-1));
}
/** Off-street terminal, with an independent one-way bus lane and a platform. */
export function cityTerminal(c:City){const x=c.columns[0],p=c.progress;return {left:x+3,right:x+19.5,from:p-112,to:p-14,lane:x+17.35,platform:x+22};}
export function cityTerminalRoad(c:City,p:number,x:number,margin=0):boolean{const b=cityTerminal(c);return x>=b.left-margin&&x<=b.right+margin&&p>=b.from-margin&&p<=b.to+margin;}
export function cityRoad(p:number,x:number):boolean {
  const c=cityAt(p,x);return !!c&&(cityGridRows(c).some(v=>Math.abs(p-v)<=(v===c.progress?cityAvenueHalf(c,x):CITY_HALF))||cityGridColumns(c).some(v=>Math.abs(x-v)<=CITY_HALF)||cityTerminalRoad(c,p,x));
}
export function citySpeedZone(p:number,x:number):boolean {
  if(cityRoad(p,x))return true;
  const c=cityAt(p,x,18);if(!c||Math.abs(p-c.progress)>CITY_HALF)return false;
  const inner=c.side===1?c.columns[0]:c.columns.at(-1)!;
  return c.side*(x-inner)>=-16&&c.side*(x-inner)<=0;
}
export function cityRoadClearance(p:number,x:number,margin:number):boolean {
  const c=cityAt(p,x,margin);if(!c)return false;
  const b=cityBounds(c);
  return cityTerminalRoad(c,p,x,margin)||(x>=b.left-margin&&x<=b.right+margin&&cityGridRows(c).some(v=>Math.abs(p-v)<=(v===c.progress?cityAvenueHalf(c,x):CITY_HALF)+margin))||
    (p>=b.from-margin&&p<=b.to+margin&&cityGridColumns(c).some(v=>Math.abs(x-v)<=CITY_HALF+margin));
}
export function citySceneryOverlap(p:number,x:number,rx:number,rp:number):boolean {
  return citiesNear(p-rp-8,p+rp+8).some(c=>{const b=cityBounds(c);return x+rx+8>=b.left&&x-rx-8<=b.right&&p+rp+8>=b.from&&p-rp-8<=b.to;});
}
/** Core junctions keep their common clock; outer intersections form a green wave.
 * Both axes use the SAME offset so their all-red clearance remains intact. */
const signalOffsets=new Map<string,number>();
export function citySignalOffset(id:number,x:number,p:number):number{
  const key=id+':'+x+':'+p,previous=signalOffsets.get(key);if(previous!==undefined)return previous;
  const c=cityAt(p,x,12);if(!c||c.id!==id)return 0;
  if(c.columns.some(v=>Math.abs(v-x)<.2)&&c.rows.some(v=>Math.abs(v-p)<.2)){signalOffsets.set(key,0);return 0;}
  const cols=cityGridColumns(c),rows=cityGridRows(c);
  const i=cols.reduce((a,v,k)=>Math.abs(v-x)<Math.abs(cols[a]-x)?k:a,0);
  const j=rows.reduce((a,v,k)=>Math.abs(v-p)<Math.abs(rows[a]-p)?k:a,0);
  const offset=((i+j*2)%5)*4;if(signalOffsets.size>6000)signalOffsets.clear();signalOffsets.set(key,offset);return offset;
}
// All-red clearance separates conflicting movements.
export function citySignalPhase(time:number,id:number,axis:CityStreet['axis'],offset=0):'red'|'red-amber'|'green'|'amber' {
  const t=((time+id*7+offset)%52+52)%52;
  return axis==='x'?(t<18?'green':t<21?'amber':t>=50?'red-amber':'red'):
    (t>=26&&t<44?'green':t>=44&&t<47?'amber':t>=24&&t<26?'red-amber':'red');
}
const boxCache=new WeakMap<City,RuralBox[]>();
export function cityBoxes(c:City):RuralBox[] {
  const cached=boxCache.get(c);if(cached)return cached;
  const rng=seededRandom(c.id*997+c.side*131),out:RuralBox[]=[];
  const colors=[0xaab8c5,0xc0c8cc,0xcfc1ae,0x8097aa,0xa2a7af];
  const add=(name:string,x:number,p:number,y:number,width:number,height:number,length:number,color:number,solid=true)=>out.push({id:`city:${c.id}:${c.side}:${name}`,x,progress:p,y,width,height,length,color,solid,yaw:0});
  // Four high-rise footprints per block, leaving room for sidewalks and junctions.
  const stationBlock=2;
  for(let i=0;i<c.columns.length-1;i++)for(let j=0;j<c.rows.length-1;j++)for(let a=0;a<2;a++)for(let b=0;b<2;b++){
    if(j===1&&b===0||i===1&&j===0||i===stationBlock&&j===0||j===0&&b===0||i===0&&j===0&&a===0)continue; // reserve blocks for the city parking and station
    const x=c.columns[i]+(a+.5)*(c.columns[i+1]-c.columns[i])/2,p=c.rows[j]+(b+.5)*(c.rows[j+1]-c.rows[j])/2;
    const width=28+rng()*10,length=28+rng()*10,height=25+rng()*95,key=`${i}:${j}:${a}:${b}`;
    add(`tower:${key}`,x,p,height/2,width,height,length,colors[Math.floor(rng()*colors.length)]);
    if(height>55)add(`roof:${key}`,x,p,height+2,width*.55,4,length*.55,0x677985,false);
  }
  const cols=cityGridColumns(c),rows=cityGridRows(c);
  for(let i=0;i<cols.length-1;i++)for(let j=0;j<rows.length-1;j++){
    const a=cols[i],b=cols[i+1],f=rows[j],t=rows[j+1];
    if(a>=c.columns[0]-.01&&b<=c.columns.at(-1)!+.01&&f>=c.rows[0]-.01&&t<=c.rows.at(-1)!+.01)continue;
    const centerX=(a+b)/2,centerP=(f+t)/2,key=`extended:${i}:${j}`,district=(i*17+j*13+c.id*7+20000)%11;
    // Leave the entire surface rail corridor clear, and provide varied land uses.
    const corridor=f<c.progress+CITY_TRAM_OFFSET+10&&t>c.progress+CITY_TRAM_OFFSET-10;
    if(!corridor&&district===0){
      add(`park:${key}`,centerX,centerP,.02,b-a-19,.04,t-f-19,0x7d9d64,false);
      for(let k=0;k<8;k++){const x=a+17+(k%4)*24,p=f+24+Math.floor(k/4)*65;add(`tree-trunk:${key}:${k}`,x,p,2,.6,4,.6,0x8c785a);add(`tree-crown:${key}:${k}`,x,p,6,6,7,6,0x4f8158,false);}
      continue;
    }
    if(!corridor&&(district===1||district===2)){
      const height=district===1?11:49,type=district===1?'mall':'hotel';
      // Ground-level arcade, broad glass-free entrances and furniture.
      // Shared boxes keep the walking and vehicle collision models consistent.
      const name=(part:string)=>`${type}:${key}:${part}`;
      const bottom=district===1?4.4:HOTEL_STOREY*HOTEL_LEVELS;
      add(name('upper'),centerX,centerP,(height+bottom)/2,76,height-bottom,58,district===1?0xd4c0a0:0xb6c4cd);
      if(district===2)for(const part of hotelParts(centerX,centerP))add(name(part.name),part.x,part.progress,part.y,part.width,part.height,part.length,part.color,part.solid);
      add(name('floor'),centerX,centerP,.025,75,.05,57,0xd4d3bf,false);
      add(name('rear'),centerX,centerP+28.75,2.2,76,4.4,.5,0xaab9be);
      for(const d of [-1,1]){
        add(name('side'+d),centerX+d*37.75,centerP,2.2,.5,4.4,58,0xb5c4c7);
        add(name('front'+d),centerX+d*21.5,centerP-28.75,2.2,32,4.4,.5,0x879da7);
        add(name('desk'+d),centerX+d*18,centerP-10,.6,9,1.2,2,0x847b6f);
        for(let k=0;k<4;k++){
          add(name('shelf'+d+':'+k),centerX+d*(14+k*6),centerP+10,.85,1.2,1.7,7,0xa9957c);
          add(name('display'+d+':'+k),centerX+d*(14+k*6),centerP+10,1.95,1,.45,6.8,[0x54898e,0xc48655,0x567b9f,0x9a6f83][k],false);
        }
      }
      add(name('canopy'),centerX,centerP-30.5,3.8,14,.35,4,0x395c69,false);
      add(name('plaza'),centerX,centerP-44,.02,72,.04,24,0xb6b8ad,false);
      continue;
    }
    for(let k=0;k<4;k++){
      const x=a+(k%2+.5)*(b-a)/2,p=f+(Math.floor(k/2)+.5)*(t-f)/2;
      if(Math.abs(p-(c.progress+CITY_TRAM_OFFSET))<32||Math.abs(p-(c.progress+CITY_METRO_OFFSET))<22)continue;
      const height=district<5?12+rng()*27:42+rng()*140,w=28+rng()*12,l=28+rng()*12,kid=`${key}:${k}`;
      add(`tower:${kid}`,x,p,height/2,w,height,l,colors[Math.floor(rng()*colors.length)]);
      if(height>60)add(`roof:${kid}`,x,p,height+2,w*.55,4,l*.55,0x677985,false);
    }
  }
  // Two pedestrian skybridges cross the central avenue between junctions.
  // Their supports are solid and remain outside the road. Decks are overhead scenery,
  // not a second drivable road level.
  for(const i of [0,2]){
    const x=(c.columns[i]+c.columns[i+1])/2,p=c.progress;
    add(`skybridge:${i}`,x,p,9,7,2.4,28,0x7192a6,false);
    for(const d of [-1,1])add(`pier:${i}:${d}`,x,p+d*12,4,1.8,8,2,0x8e969c);
  }
  const terminal=cityTerminal(c);
  add('terminal-hall',terminal.platform+15,c.progress-61,3,14,6,46,0x8295a1);
  const parking=cityParking(c),H=CITY_PARKING_HEIGHT;
  for(const [i,x] of [parking.deckLeft+1,parking.deckRight-1].entries())for(const [j,p] of [parking.from+2,parking.to-2].entries())add(`parking-column:${i}:${j}`,x,p,(H-.3)/2,.6,H-.3,.6,0x939b9e);
  // Upper-deck perimeter barriers, interrupted only at the two ramp mouths.
  for(const [i,p] of [parking.from+.12,parking.to-.12].entries())add(`parking-rail:${i}`, (parking.deckLeft+parking.deckRight)/2,p,H+.5,parking.deckRight-parking.deckLeft,1,.24,0x9ca5a7);
  for(const [i,x,entry] of [[0,parking.deckLeft+.12,parking.westRamp],[1,parking.deckRight-.12,parking.eastRamp]])for(const [j,a,b] of [[0,parking.from,entry-4.5],[1,entry+4.5,parking.to]])add(`parking-side:${i}:${j}`,x,(a+b)/2,H+.5,.24,1,b-a,0x9ca5a7);
  const flyover=cityFlyover(c);
  for(const [i,x] of [(c.columns[0]+c.columns[1])/2,(c.columns[1]+c.columns[2])/2,(c.columns[2]+c.columns[3])/2].entries()){
    const h=cityFlyoverHeight(c,x)-.45;if(h>0)add(`flyover-pier:${i}`,x,flyover.progress,h/2,2,h,3,0x939b9e);
  }
  boxCache.set(c,out);return out;
}

/** Extra right-turn lanes reach the junction. Inside the junction the
 * perpendicular street already supplies the connecting pavement. */
export function cityAvenueHalf(c:City,x:number):number {
  const distance=Math.min(...cityGridColumns(c).map(v=>Math.abs(x-v)));
  return CITY_HALF+3.5*Math.max(0,Math.min(1,distance/5));
}
export interface CityCrosswalk {id:string;cityId:number;x:number;progress:number}
/** Mid-block crossings on the inner longitudinal streets, away from bus stops. */
export function coreCityCrosswalks(c:City):CityCrosswalk[] {
  return c.columns.slice(1,-1).flatMap((x,i)=>[-60,60].map((d,j)=>({id:`${c.id}:${c.side}:${i}:${j}`,cityId:c.id,x,progress:c.progress+d})));
}
const crossingCache=new WeakMap<City,CityCrosswalk[]>();
export function cityCrosswalks(c:City):CityCrosswalk[]{
  const cached=crossingCache.get(c);if(cached)return cached;
  const core=coreCityCrosswalks(c),rows=cityGridRows(c),cols=cityGridColumns(c);
  const extended=cols.slice(1,-1).flatMap((x,i)=>rows.slice(1).map((p,j)=>({id:`${c.id}:${c.side}:outer:${i}:${j}`,cityId:c.id,x,progress:(rows[j]+p)/2}))).filter(w=>!(c.columns.includes(w.x)&&Math.abs(w.progress-c.progress)<=61));
  const result=[...core,...extended];crossingCache.set(c,result);return result;
}
export function cityWalkPhase(time:number,id:number):number {return ((time+id*7)%52+52)%52;}
export function cityWalkGreen(time:number,id:number):boolean {const t=cityWalkPhase(time,id);return t>=5&&t<14;}
export function cityCrossingSignalPhase(time:number,id:number):'red'|'red-amber'|'green'|'amber' {
  const t=cityWalkPhase(time,id);return t<22?'red':t<24?'red-amber':t<49?'green':'amber';
}
export function cityCrossingClosed(time:number,id:number):boolean {return cityCrossingSignalPhase(time,id)!=='green';}
export function cityLamps(c:City):{x:number;progress:number}[]{
  return c.columns.slice(0,-1).flatMap((x,i)=>[.25,.75].flatMap(f=>[-1,1].map(d=>({x:x+(c.columns[i+1]-x)*f,progress:c.progress+d*10.2}))));
}
export function cityExtendedLamps(c:City):{x:number;progress:number}[]{
  const cols=cityGridColumns(c),rows=cityGridRows(c);
  return rows.flatMap(p=>cols.slice(0,-1).flatMap((x,i)=>[-1,1].map(d=>({x:(x+cols[i+1])/2,progress:p+d*(p===c.progress?10.2:7)}))));
}
/** One extra, independently drivable elevated link per district. */
export function cityFlyover(c:City){return {left:c.columns[0],right:c.columns.at(-1)!,highLeft:c.columns[1]-12,highRight:c.columns[2]+12,progress:c.progress+60};}
export const CITY_FLYOVER_HALF=4.5;
export const CITY_FLYOVER_HEIGHT=6;
export function cityFlyoverHeight(c:City,x:number):number {
  const b=cityFlyover(c),t=Math.max(0,Math.min(1,(x-b.left-6)/(b.highLeft-b.left-6),(b.right-6-x)/(b.right-6-b.highRight)));
  return CITY_FLYOVER_HEIGHT*t*t*(3-2*t);
}
export function cityFlyoverAt(p:number,x:number,y:number):boolean {
  const c=cityAt(p,x,1);if(!c)return false;const b=cityFlyover(c);
  if(x<b.left-.05||x>b.right+.05||Math.abs(p-b.progress)>CITY_FLYOVER_HALF+.05)return false;
  const h=cityFlyoverHeight(c,x);return y>=h-.3&&y<=h+3;
}
/** Closed, shared deck/parapet geometry. Local Z uses the floating origin. */
export function cityFlyoverMesh(c:City,origin:number,part:'deck'|'north'|'south'):{vertices:Float32Array;indices:Uint32Array}{
  const b=cityFlyover(c),vertices:number[]=[],indices:number[]=[],rail=part!=='deck';
  const left=b.left+(rail?9:0),right=b.right-(rail?9:0),n=Math.ceil((right-left)/2);
  const low=part==='south'?CITY_FLYOVER_HALF-.22:-CITY_FLYOVER_HALF,high=part==='north'?-CITY_FLYOVER_HALF+.22:CITY_FLYOVER_HALF;
  for(let i=0;i<=n;i++){
    const x=left+(right-left)*i/n,h=cityFlyoverHeight(c,x),top=h+(rail?1:0),bottom=h-(rail?0:.45);
    for(const [y,z] of [[top,low],[top,high],[bottom,low],[bottom,high]])vertices.push(x,y,origin-b.progress+z);
    if(i>0){const a=4*(i-1),k=4*i;indices.push(a,a+1,k,a+1,k+1,k,a+2,k+2,a+3,a+3,k+2,k+3,a,k,a+2,a+2,k,k+2,a+1,a+3,k+1,a+3,k+3,k+1);}
  }
  const k=4*n;indices.push(0,2,1,1,2,3,k,k+1,k+2,k+1,k+3,k+2);
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}

/** A two-level drive-through parking garage occupies one city block. The
 * ground floor stays open, and separate straight ramps reach the upper deck. */
export const CITY_PARKING_HEIGHT=3.8;
export function cityParking(c:City){
  const left=c.columns[1],right=c.columns[2],p=c.progress;
  return {left:left+5,right:right-5,deckLeft:left+42,deckRight:right-42,from:p-105,to:p-15,westRamp:p-90,eastRamp:p-30};
}
export function cityParkingAt(p:number,x:number,y:number):boolean {
  const c=cityAt(p,x);if(!c)return false;const b=cityParking(c);
  if(x<b.left-.05||x>b.right+.05||p<b.from||p>b.to)return false;
  if(y>=-.3&&y<=2.4)return true;
  let h:number|undefined;
  if(x>=b.deckLeft&&x<=b.deckRight)h=CITY_PARKING_HEIGHT;
  else if(x<b.deckLeft&&Math.abs(p-b.westRamp)<=4.5)h=CITY_PARKING_HEIGHT*(x-b.left)/(b.deckLeft-b.left);
  else if(x>b.deckRight&&Math.abs(p-b.eastRamp)<=4.5)h=CITY_PARKING_HEIGHT*(b.right-x)/(b.right-b.deckRight);
  return h!==undefined&&y>=h-.3&&y<=h+2.6;
}
/** Surface prisms for the upper deck and its two ramps. The ground is the
 * existing flat world collider; no vertical excavation or hidden wall. */
export function cityParkingSurfaces(c:City,origin:number):{vertices:Float32Array;indices:Uint32Array}[]{
  const b=cityParking(c),H=CITY_PARKING_HEIGHT;
  const prism=(a:number,z:number,from:number,to:number,h0:number,h1:number)=>{
    const v:number[]=[];
    for(const [x,h] of [[a,h0],[z,h1]])for(const [y,p] of [[h,to],[h,from],[h-.3,to],[h-.3,from]])v.push(x,y,origin-p);
    return {vertices:new Float32Array(v),indices:new Uint32Array([0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5,0,2,1,1,2,3,4,5,6,5,7,6])};
  };
  return [prism(b.deckLeft,b.deckRight,b.from,b.to,H,H),prism(b.left,b.deckLeft,b.westRamp-4.5,b.westRamp+4.5,0,H),prism(b.deckRight,b.right,b.eastRamp-4.5,b.eastRamp+4.5,H,0)];
}
export function cityParkingBays(c:City):{x:number;progress:number;y:number}[]{
  const b=cityParking(c),out:{x:number;progress:number;y:number}[]=[];
  for(const y of [0,CITY_PARKING_HEIGHT])for(const x of [b.deckLeft+5,b.deckRight-5])for(let p=b.from+8;p<=b.to-8;p+=3.1){
    if(Math.abs(p-b.westRamp)<9||Math.abs(p-b.eastRamp)<9)continue;
    out.push({x,progress:p,y});
  }return out;
}

/** Ramp-side guards follow the sloping deck. */
export function cityParkingRails(c:City,origin:number):{vertices:Float32Array;indices:Uint32Array}[]{
  const b=cityParking(c),H=CITY_PARKING_HEIGHT,out:{vertices:Float32Array;indices:Uint32Array}[]=[];
  for(const [a,z,h0,h1,p] of [[b.left+1,b.deckLeft, H/(b.deckLeft-b.left),H,b.westRamp],[b.deckRight,b.right-1,H,H/(b.right-b.deckRight),b.eastRamp]])for(const side of [-1,1]){
    const v:number[]=[];const from=p+side*4.38-.12,to=from+.24;
    for(const [x,h] of [[a,h0],[z,h1]])for(const [y,q] of [[h+1,to],[h+1,from],[h,to],[h,from]])v.push(x,y,origin-q);
    out.push({vertices:new Float32Array(v),indices:new Uint32Array([0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5,0,2,1,1,2,3,4,5,6,5,7,6])});
  }return out;
}

export function cityFlyoverMarks(c:City,origin:number):{vertices:Float32Array;indices:Uint32Array}{
  const b=cityFlyover(c),v:number[]=[],i:number[]=[];
  const stripe=(a:number,z:number,offset:number)=>{const n=Math.ceil((z-a)/2);for(let k=0;k<n;k++){const x=a+(z-a)*k/n,q=a+(z-a)*(k+1)/n,base=v.length/3;for(const t of [x,q])for(const d of [-.065,.065])v.push(t,cityFlyoverHeight(c,t)+.025,origin-b.progress+offset+d);i.push(base,base+1,base+2,base+1,base+3,base+2);}};
  for(const d of [-4,4])stripe(b.left+9,b.right-9,d);
  for(let x=b.left+12;x<b.right-12;x+=12)stripe(x,Math.min(x+5,b.right-12),0);
  return {vertices:new Float32Array(v),indices:new Uint32Array(i)};
}
