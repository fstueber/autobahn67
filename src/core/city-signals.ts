import {citySignalPhase,type CityStreet} from './city.ts';
export type SignalPhase=ReturnType<typeof citySignalPhase>;
export interface SignalDemand {id:number;offset:number;x:number;progress:number}
/** One bounded signal controller per traffic world. The next cycle is planned
 * from the observed approach queues; the active cycle is never rewritten. */
export class AdaptiveCitySignals {
 private plans=new Map<string,{cycle:number;bias:number;expires:number}>();
 static cycle(time:number,id:number,offset:number){return Math.floor((time+id*7+offset)/52);}
 observe(time:number,demands:readonly SignalDemand[]){
  for(const d of demands){
   if(!d.offset)continue; // preserve the timed central junction/crosswalk coordination
   const cycle=AdaptiveCitySignals.cycle(time,d.id,d.offset)+1;
   const bias=Math.max(-6,Math.min(6,Math.round((d.x-d.progress)*1.5)));
   this.plans.set(d.id+':'+d.offset+':'+cycle,{cycle,bias,expires:time+104});
  }
  for(const [key,p] of this.plans)if(p.expires<time)this.plans.delete(key);
  if(this.plans.size>256){for(const k of this.plans.keys()){this.plans.delete(k);if(this.plans.size<=192)break;}}
 }
 phase(time:number,id:number,axis:CityStreet['axis'],offset=0):SignalPhase{
  const cycle=AdaptiveCitySignals.cycle(time,id,offset),b=this.plans.get(id+':'+offset+':'+cycle)?.bias??0;
  if(!b)return citySignalPhase(time,id,axis,offset);
  const t=((time+id*7+offset)%52+52)%52;
  return axis==='x'?(t<18+b?'green':t<21+b?'amber':t>=50?'red-amber':'red'):
    (t>=26+b&&t<44?'green':t>=44&&t<47?'amber':t>=24+b&&t<26+b?'red-amber':'red');
 }
}
