/** Stable, locally generated identities. No biometric data, assets or network calls. */
export type HairStyle='short'|'swept'|'curly'|'bob'|'ponytail'|'bald';
export type Outfit='casual'|'business'|'sport'|'coat'|'dress';
export interface HumanProfile {
  seed:number;height:number;build:number;shoulders:number;face:number;age:'child'|'young'|'adult'|'older';
  skin:number;hair:number;eyes:number;hairStyle:HairStyle;outfit:Outfit;trousers:number;
  glasses:boolean;beard:boolean;shoes:number;voice:number;
}
export function humanSeed(id:string):number{
  let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);
  return h>>>0;
}
const skins=[0xf1cbb0,0xdfb394,0xc58a65,0xac7757,0x956044,0x714931,0xe4b99e,0xb98d72,0x513521];
const hairs=[0x302722,0x181818,0x513b2c,0x805b39,0x9e8058,0x6d3d29,0x504b48];
const eyes=[0x554331,0x735c3d,0x345368,0x49705c,0x827c60,0x382a23];
const trousers=[0x283244,0x48515b,0x716b60,0x2d3536,0x3f4351,0x595248,0x254967];
const outfits:Outfit[]=['casual','business','sport','coat','dress'];
const styles:HairStyle[]=['short','swept','curly','bob','ponytail','bald'];
export function humanProfile(id:string):HumanProfile{
  const seed=humanSeed(id);let state=seed;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const pick=<T>(a:readonly T[])=>a[Math.floor(rand()*a.length)];
  const ageRoll=rand(),age=ageRoll<.08?'child':ageRoll<.27?'young':ageRoll>.83?'older':'adult';
  const height=age==='child'?1.18+rand()*.28:1.53+rand()*.41,build=.81+rand()*.36,shoulders=.87+rand()*.23;
  const hairStyle=age==='child'?pick(styles.slice(0,5)):pick(styles),hair=age==='older'&&rand()<.72?pick([0xaaa7a1,0x777779,0xc5c1b6]):pick(hairs);
  return {seed,height,build,shoulders,face:age==='child'?1.10+rand()*.10:.91+rand()*.17,age,skin:pick(skins),hair,eyes:pick(eyes),
    hairStyle,outfit:pick(outfits),trousers:pick(trousers),glasses:rand()<.22,beard:age!=='child'&&age!=='young'&&hairStyle!=='bob'&&hairStyle!=='ponytail'&&rand()<.22,shoes:pick([0x292828,0x453e37,0x716c62,0xd1cdc3]),voice:rand()};
}
export type HumanActivity='walk'|'run'|'stairs'|'board'|'sit'|'stand'|'phone'|'talk'|'wait';
export interface HumanWeather {rain:boolean;cold:boolean;wind:number}
export interface HumanWardrobe {coat:boolean;scarf:boolean;umbrella:boolean}
export function humanWardrobe(profile:HumanProfile,weather:HumanWeather,sheltered:boolean,seated:boolean):HumanWardrobe{
  const cold=weather.cold,coat=cold||profile.outfit==='coat';
  return {coat,scarf:cold&&profile.seed%3!==0,umbrella:weather.rain&&!sheltered&&!seated&&profile.seed%5!==0};
}
/** A pedestrian only uses idle gestures when not walking or exchanging passengers. */
export function humanActivity(profile:HumanProfile,time:number,moving:boolean,seated:boolean,slope=0,speed=0,boarding=false):HumanActivity{
  if(seated)return 'sit';if(moving)return boarding?'board':Math.abs(slope)>.13?'stairs':speed>2.2?'run':'walk';
  const t=((time+profile.seed%131)%27+27)%27;
  if(!boarding&&profile.seed%5===0&&t<12)return 'phone';
  if(!boarding&&profile.seed%7===0&&t>13&&t<21)return 'talk';
  return 'wait';
}
