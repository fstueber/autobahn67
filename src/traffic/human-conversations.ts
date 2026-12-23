import {humanSeed} from '../core/human-profile.ts';
import type {Pedestrian} from './pedestrians.ts';
/** A pair has a stable speaking/listening turn, only while waiting or seated
 * nearby on the same floor. Neither figure changes its navigation route. */
export function humanConversations(people:readonly Pedestrian[],time:number,maxPairs=6):Pedestrian[]{
  const eligible=people.filter(p=>!p.moving&&!p.boarding&&!p.luggage),chosen=new Set<string>(),changes=new Map<string,Partial<Pedestrian>>();
  for(const a of eligible){
    if(chosen.has(a.id)||changes.size>=maxPairs*2)continue;
    let best:Pedestrian|undefined,dist=2.15;
    for(const b of eligible){
      if(a.id>=b.id||chosen.has(b.id)||a.attached!==b.attached||Math.abs((a.y??0)-(b.y??0))>.35)continue;
      const d=Math.hypot(a.x-b.x,a.progress-b.progress);if(d>.75&&d<dist){best=b;dist=d;}
    }
    if(!best)continue;
    const b=best,id=a.id+'|'+b.id,seed=humanSeed(id),cycle=((time+seed%97)%28+28)%28;
    if(seed%3===0||cycle>13)continue;
    chosen.add(a.id);chosen.add(b.id);
    const aSpeak=cycle%6<3;
    const yaw=-Math.atan2(b.x-a.x,b.progress-a.progress);
    changes.set(a.id,{talking:aSpeak,listening:!aSpeak,conversationYaw:yaw,conversationId:id});
    changes.set(b.id,{talking:!aSpeak,listening:aSpeak,conversationYaw:yaw+Math.PI,conversationId:id});
  }
  return people.map(p=>changes.has(p.id)?{...p,...changes.get(p.id)}:p);
}
