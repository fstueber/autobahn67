export type PlatformTrack=1|2;
export type RailBlock='approach'|'platform-1'|'platform-2'|'exit'|'through';
/** A small station interlocking. A route is acquired atomically, held until
 * arrival, and never changes its points under a train. The through block can
 * independently be used by a train on the segregated express line. */
export class StationInterlocking {
 private occupied=new Map<RailBlock,string>();
 private routes=new Map<string,RailBlock[]>();
 reserve(owner:string,blocks:readonly RailBlock[]):boolean{
  if(!owner||!blocks.length||blocks.some(b=>this.occupied.has(b)&&this.occupied.get(b)!==owner))return false;
  this.release(owner);
  const unique=[...new Set(blocks)];for(const b of unique)this.occupied.set(b,owner);this.routes.set(owner,unique);return true;
 }
 release(owner:string){for(const b of this.routes.get(owner)??[])if(this.occupied.get(b)===owner)this.occupied.delete(b);this.routes.delete(owner);}
 owner(block:RailBlock){return this.occupied.get(block);}
 locked(owner:string){return (this.routes.get(owner)?.length??0)>1;}
 route(owner:string){return [...(this.routes.get(owner)??[])];}
}
