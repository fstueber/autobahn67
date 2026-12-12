import { roadCenter, roadOffset, roadSlope } from './driving.ts';
import { ruralCenter, ruralRoutes, scenicCenter, scenicRoute, type RuralRoute } from './rural-road.ts';

export const GARAGE_LEVELS = 5;
export const GARAGE_STOREY = 3.8;
export const GARAGE_COLORS = [0x287fbb, 0x399d67, 0xd8a52a, 0xd56a38, 0x9265bb] as const;
export const GARAGE_COLOR_NAMES = ['Blue', 'Green', 'Yellow', 'Orange', 'Purple'] as const;
export const GARAGE_ENTRY = 30;
export const GARAGE_END = 80;
export const GARAGE_DECK_HALF = 17;
export const GARAGE_HALF = 25.5;
export const GARAGE_ENTRY_HALF = 4.5;
const PAD = 8;
const SLAB = .28;

/** Local u points away from the village road; v increases with global progress. */
export interface Garage { id: string; routeId: number; scenic: boolean; progress: number; x: number; side: 1|-1; approach: number }
export interface GaragePoint { x: number; progress: number; y: number }
export interface GarageBox extends GaragePoint { width: number; length: number; height: number; color: number; kind: 'floor'|'wall'|'column'|'stripe'|'light'|'mark'|'roof'|'access' }
export interface GarageRamp { level: number; v0: number; v1: number; sections: readonly {u: number; y: number}[] }
export interface GarageBay extends GaragePoint { id: string; level: number; number: number; u: number; v: number }
export const garageFloor = (level: number) => -level * GARAGE_STOREY;

export function villageGarage(route: RuralRoute, scenic = false): Garage {
  const progress = scenic ? scenicRoute(route).village + 27 : route.village;
  const road = scenic ? scenicCenter(progress, route) : ruralCenter(progress, route);
  const side = scenic ? 1 : -1;
  const roadX = roadCenter(progress) + road * Math.hypot(1, roadSlope(progress));
  const approach = scenic ? 23 : 34;
  return { id: `${route.id}:${scenic?'scenic':'main'}`, routeId: route.id, scenic, progress, x: roadX + side*approach, side, approach };
}
export function garagesNear(from: number, to: number): Garage[] {
  return ruralRoutes(from-80,to+80).flatMap(r => [false,true].flatMap(scenic=>{
    const p=scenic?scenicRoute(r).village+27:r.village;
    return p+GARAGE_HALF>=from&&p-GARAGE_HALF<=to?[villageGarage(r,scenic)]:[];
  }));
}
export function garagePoint(g: Garage,u:number,v:number,y=0): GaragePoint { return {x:g.x+g.side*u,progress:g.progress+v,y}; }
export function garageLocal(g: Garage,x:number,progress:number) { return {u:(x-g.x)*g.side,v:progress-g.progress}; }
export function garageHole(g: Garage) { const a=garagePoint(g,0,0),b=garagePoint(g,GARAGE_ENTRY,0); return {left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),from:g.progress-GARAGE_ENTRY_HALF,to:g.progress+GARAGE_ENTRY_HALF}; }
export function garageAccessAt(g:Garage,x:number,p:number,margin=0):boolean {
  const {u,v}=garageLocal(g,x,p);return u>=-g.approach- margin && u<=GARAGE_ENTRY+margin && Math.abs(v)<=GARAGE_ENTRY_HALF+margin;
}
export function garageFootprint(g:Garage,x:number,p:number,margin=0):boolean {
  const {u,v}=garageLocal(g,x,p);return garageAccessAt(g,x,p,margin)||(u>=GARAGE_ENTRY-margin&&u<=GARAGE_END+margin&&Math.abs(v)<=GARAGE_HALF+margin);
}
export function garageRamps(): GarageRamp[] {
  const ramps:GarageRamp[]=[{level:0,v0:-GARAGE_ENTRY_HALF,v1:GARAGE_ENTRY_HALF,sections:[{u:0,y:0},{u:3,y:0},{u:27,y:garageFloor(1)},{u:GARAGE_ENTRY,y:garageFloor(1)}]}];
  for(let level=1;level<GARAGE_LEVELS;level++) {
    const north=level%2===1, start=north?garageFloor(level):garageFloor(level+1), end=north?garageFloor(level+1):garageFloor(level);
    ramps.push({level,v0:north?-GARAGE_HALF:GARAGE_DECK_HALF,v1:north?-GARAGE_DECK_HALF:GARAGE_HALF,
      sections:[{u:GARAGE_ENTRY,y:start},{u:GARAGE_ENTRY+PAD,y:start},{u:GARAGE_END-PAD,y:end},{u:GARAGE_END,y:end}]});
  }
  return ramps;
}
export function rampHeight(r:GarageRamp,u:number):number|undefined {
  for(let i=1;i<r.sections.length;i++){const a=r.sections[i-1],b=r.sections[i];if(u>=a.u-1e-7&&u<=b.u+1e-7)return a.y+(b.y-a.y)*Math.max(0,Math.min(1,(u-a.u)/(b.u-a.u)));}
}
/** Surface height nearest the chassis, independent of other stacked decks. */
export function garageSurface(g:Garage,x:number,p:number,height:number):{level:number;floor:number;ramp:boolean}|undefined {
  const {u,v}=garageLocal(g,x,p); const surfaces:{level:number;floor:number;ramp:boolean}[]=[];
  if(u>=GARAGE_ENTRY-.01&&u<=GARAGE_END+.01&&Math.abs(v)<=GARAGE_DECK_HALF+.01)for(let l=1;l<=GARAGE_LEVELS;l++)surfaces.push({level:l,floor:garageFloor(l),ramp:false});
  for(const r of garageRamps())if(v>=r.v0-.01&&v<=r.v1+.01){const y=rampHeight(r,u);if(y!==undefined)surfaces.push({level:Math.max(0,Math.min(GARAGE_LEVELS,Math.round(-y/GARAGE_STOREY))),floor:y,ramp:true});}
  // The roof is not a garage level. Chassis normally sits ~.65 m above its floor.
  return surfaces.filter(s=>height>=s.floor-.35&&height<=s.floor+2.35).sort((a,b)=>Math.abs(height-.65-a.floor)-Math.abs(height-.65-b.floor)||Number(a.ramp)-Number(b.ramp))[0];
}
export function garageAt(p:number,x:number,height:number) {
  for(const g of garagesNear(p,p)){
    if(!garageFootprint(g,x,p))continue;
    const surface=garageSurface(g,x,p,height);if(surface)return {garage:g,...surface};
  }
}
export function garageAtOffset(p:number,offset:number,height:number) {return garageAt(p,roadCenter(p)+offset*Math.hypot(1,roadSlope(p)),height);}
export function garageApproachAtOffset(p:number,offset:number):boolean {
  const x=roadCenter(p)+offset*Math.hypot(1,roadSlope(p));
  return garagesNear(p,p).some(g=>{const {u,v}=garageLocal(g,x,p);return u>=-g.approach&&u<=0&&Math.abs(v)<=GARAGE_ENTRY_HALF;});
}
export function garageRecoveryArea(p:number,offset:number):boolean {
  const x=roadCenter(p)+offset*Math.hypot(1,roadSlope(p));
  return garagesNear(p-3,p+3).some(g=>garageFootprint(g,x,p,3));
}
export function garageSceneryClear(p:number,x:number,margin=0):boolean {
  return garagesNear(p-margin,p+margin).some(g=>garageFootprint(g,x,p,margin));
}
export function garageBays(g:Garage,level:number):GarageBay[] {
  if(!Number.isInteger(level)||level<1||level>GARAGE_LEVELS)return [];
  const bays:GarageBay[]=[];
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const u=42+i*3.3,v=side*12.5,number=bays.length+1;
    bays.push({...garagePoint(g,u,v,garageFloor(level)),u,v,level,number,id:`${g.id}:B${level}:${number}`});
  }
  return bays;
}
/** Shared solid and decorative boxes. Ramp openings exist only at flat pads. */
export function garageBoxes(g:Garage):GarageBox[] {
  const boxes:GarageBox[]=[];
  const box=(u:number,v:number,y:number,width:number,length:number,height:number,kind:GarageBox['kind'],color:number)=>boxes.push({...garagePoint(g,u,v,y),width,length,height,kind,color});
  const concrete=0x9ca1a5,wall=0xc2c5c7;
  const middle=(GARAGE_ENTRY+GARAGE_END)/2, width=GARAGE_END-GARAGE_ENTRY;
  box(-g.approach/2,0,.012,g.approach,2*GARAGE_ENTRY_HALF,.024,'access',0x65696b);
  // Underground perimeter, including ramp wells. Above-ground terrain is the roof.
  for(const v of [-GARAGE_HALF-.15,GARAGE_HALF+.15])box(middle,v,garageFloor(5)/2,width+.6,.3,-garageFloor(5)+.6,'wall',wall);
  // Open the end wall on B5 only: the central aisle leads to the exit tunnel.
  const bottom=garageFloor(5)-.3, split=garageFloor(4)-.3, top=.3;
  box(GARAGE_END+.15,0,(split+top)/2,.3,GARAGE_HALF*2+.6,top-split,'wall',wall);
  for(const side of [-1,1]){
    const inner=3.2,outer=GARAGE_HALF+.3;
    box(GARAGE_END+.15,side*(inner+outer)/2,(bottom+split)/2,.3,outer-inner,split-bottom,'wall',wall);
  }
  // The entrance ramp is open to the sky; retaining walls and raised kerbs keep cars out of the excavation.
  for(const v of [-GARAGE_ENTRY_HALF-.15,GARAGE_ENTRY_HALF+.15])box(GARAGE_ENTRY/2,v,-1.7,GARAGE_ENTRY,.3,4.6,'wall',wall);
  for(let l=1;l<=GARAGE_LEVELS;l++) {
    const y=garageFloor(l),color=GARAGE_COLORS[l-1];
    box(middle,0,y-SLAB/2,width,2*GARAGE_DECK_HALF,SLAB,'floor',0x858b90);
    // The west/end wall has the entrance opening on B1 only.
    if(l===1){for(const v of [-15.15,15.15])box(GARAGE_ENTRY-.15,v,y+1.75,.3,21.3,3.5,'wall',wall);}
    else box(GARAGE_ENTRY-.15,0,y+1.75,.3,2*GARAGE_HALF,3.5,'wall',wall);
    // Close the boundary to a ramp except at the flat connection(s) on this floor.
    for(const side of [-1,1]) {
      const ramps=garageRamps().filter(r=>r.level>0&&Math.sign(r.v0+r.v1)===side);
      const gaps=ramps.flatMap(r=>r.sections[0].y===y?[[GARAGE_ENTRY,GARAGE_ENTRY+PAD]]:r.sections.at(-1)!.y===y?[[GARAGE_END-PAD,GARAGE_END]]:[]);
      let from=GARAGE_ENTRY;
      for(const [a,b] of [...gaps,[GARAGE_END,GARAGE_END]].sort((a,b)=>a[0]-b[0])) {
        if(a>from){box((a+from)/2,side*(GARAGE_DECK_HALF+.12),y+1.75,a-from,.24,3.5,'wall',wall);box((a+from)/2,side*(GARAGE_DECK_HALF-.015),y+1.2,a-from,.04,.55,'stripe',color);}
        from=Math.max(from,b);
      }
    }
    // Columns at the perimeter and between the marked bays, not in the driving aisle.
    for(const u of [38.5,71.5])for(const v of [-15.8,15.8]){
      box(u,v,y+1.75,.65,.65,3.5,'column',concrete);box(u,v,y+1.1,.69,.69,.65,'stripe',color);
    }
    for(const bay of garageBays(g,l)) {
      box(bay.u-1.6,bay.v,y+.012,.075,6,.024,'mark',0xe8e8df);
      box(bay.u+1.6,bay.v,y+.012,.075,6,.024,'mark',0xe8e8df);
      box(bay.u,bay.v+Math.sign(bay.v)*3,y+.012,3.2,.075,.024,'mark',0xe8e8df);
    }
    for(const u of [36,47,58,69,76])for(const v of [-6.5,6.5])box(u,v,y+3.36,.18,2.4,.11,'light',0xe6f8ff);
  }
  return boxes;
}
/** A closed ramp prism. The winding is corrected for mirrored village entrances. */
export function garageRampMesh(g:Garage,r:GarageRamp,origin:number,part:'surface'|'rail'|'mark'): {vertices:Float32Array;indices:Uint32Array} {
  const vertices:number[]=[],indices:number[]=[];
  const rail=part==='rail',mark=part==='mark';
  // Low retaining barrier along the deck-facing sloped edge only; pads remain open.
  const sections=rail?r.sections.slice(1,-1):r.sections;
  const v0=rail?(r.v0<0&&r.level!==0?r.v1-.18:r.v0):mark?(r.v0+r.v1)/2-.06:r.v0;
  const v1=rail?v0+.18:mark?v0+.12:r.v1;
  for(const {u,y} of sections)for(const [h,v] of [[y+(rail?1.05:mark?.018:0),v0],[y+(rail?1.05:mark?.018:0),v1],[y-(rail?0:mark?-.012:SLAB),v0],[y-(rail?0:mark?-.012:SLAB),v1]]){
    const p=garagePoint(g,u,v,h);vertices.push(p.x,p.y,origin-p.progress);
  }
  for(let i=0;i<sections.length-1;i++){
    const a=4*i,b=a+4;indices.push(a,b,a+1,a+1,b,b+1,a+2,a+3,b+2,a+3,b+3,b+2,a,a+2,b,a+2,b+2,b,a+1,b+1,a+3,a+3,b+1,b+3);
  }
  const last=4*(sections.length-1);indices.push(0,1,2,1,3,2,last,last+2,last+1,last+1,last+2,last+3);
  if(g.side===-1)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}
export function garageOffset(g:Garage,u:number,v:number):number {const p=garagePoint(g,u,v);return roadOffset(p.x,p.progress);}
