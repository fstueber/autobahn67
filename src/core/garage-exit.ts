import { roadCenter, roadOffset, roadSlope, ROAD_HALF, LANE_WIDTH } from './driving.ts';
import { GARAGE_END, garageFloor, garagePoint, villageGarage, type GaragePoint } from './garage.ts';
import { ruralRoutes, type RuralRoute } from './rural-road.ts';
import { AUX_TAPER, rampSmooth } from './ramp-profile.ts';

// Two B5 corridors converge into a single, one-way exit. The shared ascent
// remains well outside the motorway until the auxiliary lane begins.
export const EXIT_HALF = 3.2;
export const EXIT_CLEARANCE = 3.45;
export const EXIT_COLORS = [0x34dfff,0x9660ff,0xff51bc,0x496dff,0x35efc0] as const;
export const EXIT_CURVE = 24;
const OFFSET = 40;
const Y = garageFloor(5);
const worldX = (p:number,o:number) => roadCenter(p)+o*Math.hypot(1,roadSlope(p));
export const garageExitLayout = (r:RuralRoute) => ({join:r.village+320,portal:r.village+620,parallel:r.village+770,end:r.village+1070});
export function garageExitRampBand(p:number,r:RuralRoute):readonly [number,number]|undefined {
  const {portal,parallel,end}=garageExitLayout(r);
  if(p<portal||p>end)return;
  const taper=rampSmooth((end-p)/AUX_TAPER),half=LANE_WIDTH/2;
  const c=ROAD_HALF+half*taper+(OFFSET-ROAD_HALF-half)* (1-rampSmooth((p-portal)/(parallel-portal)));
  const h=half*(.4+.6*taper)+(EXIT_HALF-half)*(1-rampSmooth((p-portal)/(parallel-portal)));
  return [c-h,c+h];
}
export function garageExitOpening(p:number):boolean {
  return ruralRoutes(p,p).some(r=>{const b=garageExitRampBand(p,r);return !!b&&b[0]<=ROAD_HALF+3.5;});
}
export interface ExitSlice {left:number;right:number;progress:number;y:number; dx?:number;dp?:number}
interface Section {a:ExitSlice;b:ExitSlice;leftWall:boolean;rightWall:boolean;roof:boolean;surface:boolean}
function band(p:number,x:number,h:number,y:number):ExitSlice {return {left:x-h,right:x+h,progress:p,y};}
function branchCenter(r:RuralRoute,scenic:boolean,p:number):number {
  const g=villageGarage(r,scenic),mouth=garagePoint(g,GARAGE_END,0,Y),start=g.progress+EXIT_CURVE;
  const from=scenic?r.village+65:start;
  const t=rampSmooth((p-from)/(garageExitLayout(r).join-from));
  return (mouth.x+g.side*EXIT_CURVE)*(1-t)+worldX(p,OFFSET)*t;
}
function branchArc(r:RuralRoute,scenic:boolean):Section[] {
  const g=villageGarage(r,scenic),m=garagePoint(g,GARAGE_END,0,Y),out:Section[]=[];
  // Slices are normal to the tangent, including the transverse B5 opening.
  const at=(i:number):ExitSlice=>{const t=i*Math.PI/48,x=m.x+g.side*EXIT_CURVE*Math.sin(t),p=m.progress+EXIT_CURVE*(1-Math.cos(t));
    return {left:x-EXIT_HALF*Math.sin(t),right:x+EXIT_HALF*Math.sin(t),progress:p,y:Y,dx:g.side*Math.cos(t),dp:Math.sin(t)};};
  for(let i=0;i<24;i++)out.push({a:at(i),b:at(i+1),leftWall:true,rightWall:true,roof:true,surface:false});
  return out;
}
function edge(s:ExitSlice,side:0|1):GaragePoint {
  const x=side?s.right:s.left;
  return {x,progress:s.progress+(side?-1:1)*(s.dx??0)*EXIT_HALF,y:s.y};
}
/** Floor, walls and roof use the same cross sections. On merging branches,
 * build the union of both bands rather than leaving a wall in the junction. */
const cache=new Map<number,Section[]>();
const nearbyCache=new WeakMap<Section[],Map<number,Section[]>>();
function localSections(r:RuralRoute,p:number):Section[]{
  const all=sections(r);let index=nearbyCache.get(all);
  if(!index){index=new Map();for(const s of all){const b=bounds(s);for(let i=Math.floor((b.from-9)/8);i<=Math.floor((b.to+9)/8);i++){const list=index.get(i)??[];list.push(s);index.set(i,list);}}nearbyCache.set(all,index);}
  return index.get(Math.floor(p/8))??[];
}
function sections(r:RuralRoute):Section[] {
  const cached=cache.get(r.id);if(cached)return cached;
  const out=[...branchArc(r,false),...branchArc(r,true)],l=garageExitLayout(r);
  const starts=[false,true].map(s=>villageGarage(r,s).progress+EXIT_CURVE);
  const first=Math.min(...starts);
  const at=(p:number,i:number)=>{
    const x=branchCenter(r,!!i,p);
    // Longitudinal slices are not perpendicular on the diagonal branch.
    // Expand their horizontal width to preserve the actual tunnel clearance.
    const slope=branchCenter(r,!!i,p+.05)-branchCenter(r,!!i,p-.05);
    return band(p,x,EXIT_HALF*Math.hypot(1,slope/.1),Y);
  };
  for(let p=first;p<l.join;p++){
    const q=p+1,active=[0,1].filter(i=>p>=starts[i]);
    const aa=active.map(i=>at(p,i)),bb=active.map(i=>at(q,i));
    const emit=(a:ExitSlice,b:ExitSlice)=>out.push({a,b,leftWall:true,rightWall:true,roof:true,surface:false});
    if(aa.length!==2){for(let i=0;i<aa.length;i++)emit(aa[i],bb[i]);continue;}
    // Split precisely wherever two interpolated edges meet. A union made
    // only at whole-metre samples can create a transverse wall or a gap
    // when the two corridors first touch or swap lateral order.
    const cuts=[0,1];
    for(const a of ['left','right'] as const)for(const b of ['left','right'] as const){
      const d0=aa[0][a]-aa[1][b],d1=bb[0][a]-bb[1][b];
      if(d0*d1<0)cuts.push(d0/(d0-d1));
    }
    cuts.sort((a,b)=>a-b);
    const interpolate=(i:number,t:number):ExitSlice=>({left:aa[i].left+(bb[i].left-aa[i].left)*t,right:aa[i].right+(bb[i].right-aa[i].right)*t,progress:p+t,y:Y});
    const union=(v:ExitSlice[])=>({...v[0],left:Math.min(...v.map(a=>a.left)),right:Math.max(...v.map(a=>a.right))});
    for(let i=1;i<cuts.length;i++){
      const u=cuts[i-1],v=cuts[i];if(v-u<1e-8)continue;
      const a=[interpolate(0,u),interpolate(1,u)],b=[interpolate(0,v),interpolate(1,v)],m=[interpolate(0,(u+v)/2),interpolate(1,(u+v)/2)];
      if(Math.max(m[0].left,m[1].left)<=Math.min(m[0].right,m[1].right))emit(union(a),union(b));
      else for(let j=0;j<2;j++)emit(a[j],b[j]);
    }
  }
  const shared=(p:number):ExitSlice=>{
    if(p>=l.portal){const b=garageExitRampBand(p,r)!;return {left:worldX(p,b[0]),right:worldX(p,b[1]),progress:p,y:0};}
    return band(p,worldX(p,OFFSET),EXIT_HALF*Math.hypot(1,(worldX(p+.05,OFFSET)-worldX(p-.05,OFFSET))/.1),Y*(1-rampSmooth((p-l.join)/(l.portal-l.join))));
  };
  for(let p=l.join;p<l.end;p++){
    const a=shared(p),b=shared(p+1),surface=p>=l.portal;
    out.push({a,b,leftWall:!surface,rightWall:!surface,roof:b.y<=-EXIT_CLEARANCE-.6,surface});
  }
  if(cache.size>=8)cache.delete(cache.keys().next().value!);cache.set(r.id,out);return out;
}
function bounds(s:Section) {
  const corners=[edge(s.a,0),edge(s.a,1),edge(s.b,0),edge(s.b,1)];
  return {left:Math.min(...corners.map(v=>v.x)),right:Math.max(...corners.map(v=>v.x)),from:Math.min(...corners.map(v=>v.progress)),to:Math.max(...corners.map(v=>v.progress))};
}
export interface ExitHole {left:number;right:number;from:number;to:number}
/** Open cutting where the car's headroom reaches the ground slab. */
export function garageExitHoles(from:number,to:number):ExitHole[] {
  const out:ExitHole[]=[];
  for(const r of ruralRoutes(from,to))for(const s of sections(r)){
    if(s.roof||s.surface&&s.a.progress>=garageExitLayout(r).portal+4)continue;
    const b=bounds(s);if(b.to<=from||b.from>=to)continue;
    out.push({...b,left:b.left-1,right:b.right+1});
  }
  return out;
}
export function garageExitNear(from:number,to:number):boolean {
  return ruralRoutes(from,to).some(r=>{const l=garageExitLayout(r);return to>=villageGarage(r,true).progress-EXIT_HALF&&from<=l.end;});
}
export function garageExitAt(p:number,x:number,height:number):{floor:number;covered:boolean;surface:boolean}|undefined {
  for(const r of ruralRoutes(p-5,p+5)){
    const l=garageExitLayout(r);if(p<villageGarage(r,true).progress-5||p>l.end+3)continue;
    // Projection onto each sampled centreline, including the perpendicular mouth.
    for(const s of localSections(r,p)){
      if(s.a.dx===undefined&&p>=s.b.progress)continue;
      if(p<Math.min(s.a.progress,s.b.progress)-EXIT_HALF-2||p>Math.max(s.a.progress,s.b.progress)+EXIT_HALF+2)continue;
      const a=edge(s.a,0),b=edge(s.a,1),c=edge(s.b,0),d=edge(s.b,1);
      // Interpolate on the very same two triangles as the physical floor.
      // Unlike nearest-centre projection this cannot select a neighbouring
      // level, a point outside the mouth, or the wrong side of a junction.
      for(const [u,v,w] of [[a,b,c],[b,d,c]]){
        const den=(v.progress-w.progress)*(u.x-w.x)+(w.x-v.x)*(u.progress-w.progress);
        if(Math.abs(den)<1e-8)continue;
        const f=((v.progress-w.progress)*(x-w.x)+(w.x-v.x)*(p-w.progress))/den;
        const g=((w.progress-u.progress)*(x-w.x)+(u.x-w.x)*(p-w.progress))/den;
        const h=1-f-g;if(Math.min(f,g,h)<-1e-5)continue;
        const y=f*u.y+g*v.y+h*w.y;
        if(height>=y-.45&&height<=y+2.55)return {floor:y,covered:s.roof,surface:s.surface};
      }
    }
  }
}
export function garageExitAtOffset(p:number,o:number,height=.65){return garageExitAt(p,worldX(p,o),height);}
export function garageExitRecovery(p:number,o:number):boolean {
  const x=worldX(p,o);for(const r of ruralRoutes(p-8,p+8)){
    if(p<villageGarage(r,true).progress-8||p>garageExitLayout(r).end+8)continue;
    for(const s of localSections(r,p)){if(p<s.a.progress-8||p>s.b.progress+8)continue;const b=bounds(s);if(x>=b.left-5&&x<=b.right+5&&p>=b.from-5&&p<=b.to+5)return true;}
  }return false;
}
export function garageExitSceneryClear(p:number,x:number,rx:number,rp:number):boolean {
  for(const r of ruralRoutes(p-rp,p+rp)){
    const l=garageExitLayout(r);if(p+rp<l.join||p-rp>l.end)continue;
    for(const s of sections(r)){if(s.roof||s.b.progress<p-rp||s.a.progress>p+rp)continue;const b=bounds(s);if(x+rx>=b.left-2&&x-rx<=b.right+2)return true;}
  }return false;
}
export function garageExitRoofs(from:number,to:number){
  const out:{x:number;progress:number;halfWidth:number;halfLength:number;top:number;cos:number;sin:number}[]=[];
  for(const r of ruralRoutes(from,to))for(const s of sections(r))if(s.roof){const b=bounds(s);if(b.to<from||b.from>to)continue;out.push({x:(b.left+b.right)/2,progress:(b.from+b.to)/2,halfWidth:(b.right-b.left)/2,halfLength:(b.to-b.from)/2,top:Math.max(s.a.y,s.b.y)+EXIT_CLEARANCE+.25,cos:1,sin:0});}
  return out;
}
export type ExitPart='floor'|'walls'|'roof'|'marks';
/** Chunk-owned triangles. Winding of the floor faces upwards, roof downwards.
 * Wall meshes are also physical barriers, excluded from suspension queries. */
export function garageExitMesh(from:number,to:number,origin:number,part:ExitPart){
  const vertices:number[]=[],indices:number[]=[];
  const quad=(a:GaragePoint,b:GaragePoint,c:GaragePoint,d:GaragePoint,reverse=false)=>{
    const n=vertices.length/3;for(const p of [a,b,c,d])vertices.push(p.x,p.y,origin-p.progress);
    indices.push(...(reverse?[n,n+2,n+1,n+1,n+2,n+3]:[n,n+1,n+2,n+1,n+3,n+2]));
  };
  const h=(p:GaragePoint,y:number)=>({...p,y:p.y+y});
  for(const r of ruralRoutes(from-5,to+5))for(const s of sections(r)){
    // Ownership follows the section's centre; adjacent chunks share endpoints.
    const p=(s.a.progress+s.b.progress)/2;if(p<from||p>=to)continue;
    const a=edge(s.a,0),b=edge(s.a,1),c=edge(s.b,0),d=edge(s.b,1);
    // In the transverse arc left/right are always normal to the direction of travel.
    if(part==='floor')quad(h(a,s.surface?.028:0),h(b,s.surface?.028:0),h(c,s.surface?.028:0),h(d,s.surface?.028:0));
    if(part==='roof'&&s.roof)quad(h(a,EXIT_CLEARANCE),h(b,EXIT_CLEARANCE),h(c,EXIT_CLEARANCE),h(d,EXIT_CLEARANCE),true);
    if(part==='walls'&&!s.surface){
      const top=(v:GaragePoint)=>s.roof?EXIT_CLEARANCE:Math.max(1.05,-v.y+.8);
      if(s.leftWall)quad(a,c,h(a,top(a)),h(c,top(c)));
      if(s.rightWall)quad(b,h(b,top(b)),d,h(d,top(d)));
    }
    if(part==='marks'&&s.surface){
      const inner=(u:GaragePoint,v:GaragePoint,t:number)=>({x:u.x+(v.x-u.x)*t,progress:u.progress+(v.progress-u.progress)*t,y:.041});
      quad(inner(a,b,.94),inner(a,b,.98),inner(c,d,.94),inner(c,d,.98));
      if(!garageExitOpening(p)||Math.floor(p/5)%2===0)quad(inner(a,b,.02),inner(a,b,.06),inner(c,d,.02),inner(c,d,.06));
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}
export function garageExitLamps(from:number,to:number):{x:number;progress:number;y:number;color:number}[]{
  const out:{x:number;progress:number;y:number;color:number}[]=[];
  for(const r of ruralRoutes(from-5,to+5))for(const s of sections(r)){
    const p=s.a.progress;if(!s.roof||p<from||p>=to)continue;
    if(s.a.dx!==undefined){if(Math.abs(Math.atan2(s.a.dp!,Math.abs(s.a.dx))*48/Math.PI%5)>1e-6&&Math.abs(Math.atan2(s.a.dp!,Math.abs(s.a.dx))*48/Math.PI%5-5)>1e-6)continue;}else if(p%8!==0)continue;
    out.push({x:(s.a.left+s.a.right)/2,progress:p,y:s.a.y+EXIT_CLEARANCE-.16,color:EXIT_COLORS[((Math.floor(p/8)%EXIT_COLORS.length)+EXIT_COLORS.length)%EXIT_COLORS.length]});
  }return out;
}

/** Waypoints of either complete route, from the B5 aisle to the motorway. */
export function garageExitPath(r:RuralRoute,scenic:boolean):GaragePoint[]{
  const g=villageGarage(r,scenic),l=garageExitLayout(r),out=[garagePoint(g,GARAGE_END-8,0,Y)];
  const mid=(s:ExitSlice):GaragePoint=>({x:(s.left+s.right)/2,progress:s.progress,y:s.y});
  for(const s of branchArc(r,scenic))out.push(mid(s.a));
  for(let p=g.progress+EXIT_CURVE;p<l.join;p++)out.push({x:branchCenter(r,scenic,p),progress:p,y:Y});
  for(let p=l.join;p<=l.end;p++){
    const b=garageExitRampBand(p,r);
    out.push({x:worldX(p,b?(b[0]+b[1])/2:OFFSET),progress:p,y:b?0:Y*(1-rampSmooth((p-l.join)/(l.portal-l.join)))});
  }
  return out;
}
