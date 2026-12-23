import {humanProfile,humanSeed} from './human-profile.ts';
import type {Pedestrian} from '../traffic/pedestrians.ts';
export interface CrowdListener {x:number;progress:number;y:number;yaw:number}
export type HumanSoundKind='steps'|'luggage'|'murmur';
export interface HumanSound {id:string;kind:HumanSoundKind;distance:number;gain:number;pan:number;pitch:number;event:number;person:Pedestrian}
export const MAX_HUMAN_SOUND_SOURCES=6;
/** A bounded, listener-relative spatial mix. People on other floors are
 * attenuated and distinct IDs remain stable as the scene origin moves. */
export function humanSoundSources(listener:CrowdListener,people:readonly Pedestrian[],time:number,max=MAX_HUMAN_SOUND_SOURCES):HumanSound[]{
  const out:HumanSound[]=[];
  for(const person of people){
    const dx=person.x-listener.x,dp=person.progress-listener.progress,dy=(person.y??0)-listener.y;
    const distance=Math.hypot(dx,dp,dy*2.7);if(distance>19||Math.abs(dy)>2.6)continue;
    const kind=person.talking?'murmur':person.moving?person.luggage?'luggage':'steps':undefined;if(!kind)continue;
    const seed=humanSeed(person.id),profile=humanProfile(person.id),gain=(kind==='murmur'?.17:kind==='luggage'?.135:.105)/(1+distance*distance*.16);
    const pan=Math.max(-1,Math.min(1,(dx*Math.cos(listener.yaw)+dp*Math.sin(listener.yaw))/Math.max(1,Math.hypot(dx,dp))));
    const rate=kind==='murmur'?.62:kind==='luggage'?1.5:1.9,event=Math.floor(time*rate+(seed%100)/100);
    out.push({id:person.id,kind,distance,gain,pan,pitch:.85+profile.voice*.30,event,person});
  }
  return out.sort((a,b)=>b.gain-a.gain||a.id.localeCompare(b.id)).slice(0,Math.max(0,Math.min(MAX_HUMAN_SOUND_SOURCES,max)));
}
const lines=['Wollen wir nachher noch einen Kaffee trinken?','Ja, das passt gut. Wir haben noch Zeit.','Weißt du, wann es weitergeht?','Ich schaue gleich noch einmal nach.','Wir treffen uns dann am Ausgang.','Schau mal, da vorne ist noch Platz.','Das Wetter soll später besser werden.','Ich bin heute schon früh unterwegs.'];
export function humanVoiceLine(id:string,time:number){
  const seed=humanSeed(id),profile=humanProfile(id);
  return {text:lines[(seed+Math.floor(time/8))%lines.length],voice:profile.voice,pitch:.82+profile.voice*.35,rate:.90+(seed%11)/50};
}
/** Original non-verbal contact and distant voice textures, designed as
 * one-shot sounds rather than a continuously repeating crowd loop. */
export function humanSoundSamples(kind:HumanSoundKind,sampleRate:number):Float32Array{
  const duration=kind==='murmur'?1.4:kind==='luggage'?.48:.23,n=Math.floor(sampleRate*duration),data=new Float32Array(n);
  let seed=kind==='murmur'?4453:kind==='luggage'?8759:2243,noise=0,phase=0;
  for(let i=0;i<n;i++){
    const t=i/sampleRate,fade=Math.min(1,t*120)*Math.min(1,(duration-t)*25);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;const r=seed/2147483648-1;noise=.91*noise+.09*r;
    if(kind==='steps'){
      const heel=Math.exp(-t*48)*(.40*noise+.16*Math.sin(2*Math.PI*74*t));
      const toe=t>.085?Math.exp(-(t-.085)*37)*(.22*r+.14*noise):0;data[i]=(heel+toe)*fade;
    }else if(kind==='luggage'){
      const pulse=.44+.28*Math.sin(t*84)+.12*Math.sin(t*143);
      data[i]=fade*(noise*.43*pulse+r*.055*pulse+.035*Math.sin(t*2*Math.PI*135));
    }else{
      const syllable=Math.pow(Math.max(0,Math.sin(t*13.4)+.45*Math.sin(t*21.2)),1.6)*.6;
      phase+=2*Math.PI*(116+18*Math.sin(t*4.3)+10*Math.sin(t*9.1))/sampleRate;
      let harmonics=0;for(let h=1;h<=12;h++){const f=h*126,formant=.35*Math.exp(-(((f-510)/250)**2))+.18*Math.exp(-(((f-1360)/410)**2));harmonics+=Math.sin(phase*h)*formant/h;}
      data[i]=fade*syllable*(harmonics*.4+noise*.24);
    }
    data[i]=Math.max(-1,Math.min(1,data[i]));
  }
  return data;
}
