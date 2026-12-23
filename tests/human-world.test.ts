import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {humanProfile,humanWardrobe,humanActivity} from '../src/core/human-profile.ts';
import {humanHead,hairCap,humanSurface,clothTorso} from '../src/rendering/human-geometry.ts';
import {humanPose,newHumanMotion,solveLeg,updateHumanMotion} from '../src/core/human-motion.ts';
import {crowdBudget,selectCrowd,PedestrianModels,type CrowdView} from '../src/rendering/pedestrians.ts';
import {BusCabinCrowd,busSeats,localOccupant,travelCabinPeople} from '../src/traffic/cabin-passengers.ts';
import {humanConversations} from '../src/traffic/human-conversations.ts';
import {humanSoundSources,humanSoundSamples,humanVoiceLine} from '../src/core/human-audio.ts';
import {travelRoutes,travelPose} from '../src/core/travel-network.ts';
import type {Pedestrian} from '../src/traffic/pedestrians.ts';
import {parseSave,type GameSave} from '../src/core/journey.ts';

const person=(id='a',x=0,progress=0):Pedestrian=>({id,x,progress,y:0,yaw:0,moving:false,stride:0,color:0x567b91});
const view:CrowdView={x:0,progress:0,y:1.55,time:0,quality:'ultra',weather:{rain:false,cold:false,wind:0}};

test('0.4.88 original smooth body meshes are finite and correctly wound',()=>{
 const head=humanHead(),h=humanHead(0);assert.ok(head.getAttribute('position').count>h.getAttribute('position').count*4);
 for(const geom of [head,h,hairCap('curly'),clothTorso()]){
  const p=geom.getAttribute('position'),n=geom.getAttribute('normal');
  for(let i=0;i<p.count;i++)assert.ok([p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].every(Number.isFinite));
  assert.ok(geom.index!.count>0);geom.computeBoundingBox();assert.ok(geom.boundingBox!.max.y>geom.boundingBox!.min.y);
 }
 // A face vertex near the forehead points outwards, not into the skull.
 const p=head.getAttribute('position'),n=head.getAttribute('normal');let frontal=0;
 for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<.01&&p.getZ(i)<-.07&&p.getY(i)>.15&&p.getY(i)<.19){assert.ok(n.getZ(i)<-.4);frontal++;}
 assert.ok(frontal>0);
});
test('0.4.89 skin and hair surface maps contain microdetail without external assets',()=>{
 const skin=humanSurface('skin',32),hair=humanSurface('hair',32);
 assert.equal(skin.map.image.data.length,4096);assert.ok(new Set(skin.normalMap.image.data).size>5);
 assert.notDeepEqual(skin.map.image.data,hair.map.image.data);
});
test('0.4.90 deterministic diversity includes ages, skin, hair, clothes and heights',()=>{
 const ps=Array.from({length:400},(_,i)=>humanProfile('person:'+i));
 assert.deepEqual(ps[0],humanProfile('person:0'));
 assert.equal(new Set(ps.map(p=>p.age)).size,4);assert.ok(new Set(ps.map(p=>p.skin)).size>=8);assert.ok(new Set(ps.map(p=>p.hairStyle)).size>=5);
 assert.ok(Math.max(...ps.map(p=>p.height))-Math.min(...ps.map(p=>p.height))>.6);
 assert.ok(ps.filter(p=>p.age==='child').every(p=>!p.beard&&p.height<1.46));
});
test('0.4.91 inverse kinematics preserves measured leg lengths and stance',()=>{
 for(const z of [-.35,-.2,0,.2,.35]){const l=solveLeg(.86,0,.078,z);
  assert.ok(Math.abs(Math.hypot(l.hipY-l.kneeY,l.hipZ-l.kneeZ)-.43)<1e-5);
  assert.ok(Math.abs(Math.hypot(l.kneeY-l.ankleY,l.kneeZ-l.ankleZ)-.425)<1e-5);
 }
 const p={...person(),moving:true},s=newHumanMotion(p,0),profile=humanProfile(p.id);
 let motion=s;
 for(let i=1;i<200;i++){p.progress+=.013;motion=updateHumanMotion(motion,p,i*.01,i);const pose=humanPose(profile,motion,p,i*.01);assert.ok(pose.left.ankleY>=.065);assert.ok(pose.right.ankleY>=.065);}
 assert.ok(motion.phase>0&&motion.phase<1);assert.equal(humanActivity(profile,0,true,false,.2,1.3),'stairs');assert.equal(humanActivity(profile,0,true,false,0,3),'run');
});
test('0.4.92 eyes blink and waiting conversations alternate, without crossing floors',()=>{
 const p=person('blink'),s=newHumanMotion(p,0),profile=humanProfile(p.id);
 let shut=1;for(let t=0;t<12;t+=.01)shut=Math.min(shut,humanPose(profile,s,p,t).blink);assert.ok(shut<.09);
 const a=person('alpha'),b=person('beta',1),other={...person('gamma',1),y:8};
 // Search a deterministic eligible pair and verify at most one speaks at a time.
 let paired=false;
 for(let i=0;i<30;i++)for(let t=0;t<30;t++){const q=humanConversations([a,{...b,id:'beta'+i},other],t);if(q[0].conversationId){assert.notEqual(q[0].talking,q[1].talking);assert.equal(q[2].conversationId,undefined);paired=true;}}
 assert.ok(paired);
});
test('0.4.93 seated occupants remain on real seats and follow moving vehicle transforms',()=>{
 const seats=busSeats(),pose={x:10,progress:20,y:1.5,yaw:0},slot=seats[0],q=localOccupant('r',0x444444,slot,pose);
 assert.equal(q.progress,pose.progress-slot.z);assert.equal(q.y,pose.y+slot.y);assert.equal(q.seated,true);
 const rotated=localOccupant('r',0,slot,{...pose,yaw:Math.PI/2});assert.ok(Math.abs(rotated.x-(pose.x+slot.z))<1e-7);
 const tracker=new BusCabinCrowd(),r0={id:'a',color:1,destination:2},r1={id:'b',color:2,destination:3},r2={id:'c',color:3,destination:4};
 const before=tracker.occupants('bus',[r0,r1],pose,0,false,seats);const after=tracker.occupants('bus',[r1,r2],pose,1,true,seats);
 assert.equal(after.find(p=>p.id==='b')!.x,before.find(p=>p.id==='b')!.x);
 assert.equal(after.find(p=>p.id==='c')!.seated,false);
 assert.equal(tracker.occupants('bus',[r1,r2],pose,8,false,seats).find(p=>p.id==='c')!.seated,true);
 assert.ok(busSeats(true).some(s=>s.y>0));assert.ok(busSeats(false,true).length>0);
 const route=travelRoutes(0).find(r=>r.kind==='airplane')!,a=travelPose(route,0);
 assert.ok(travelCabinPeople(route,a,{x:a.x,progress:a.progress,y:a.y}).some(p=>p.seated&&p.sheltered));
});
test('0.4.94 passengers board and sit with a smooth articulated transition',()=>{
 const p=person('rider'),s=newHumanMotion(p,0),profile=humanProfile(p.id);
 let state=s;p.seated=true;p.attached=true;for(let i=1;i<40;i++)state=updateHumanMotion(state,p,i*.04,i);
 assert.ok(state.seat>.99);const pose=humanPose(profile,state,p,1.56);assert.ok(pose.hip<.64);assert.ok(pose.left.kneeZ<-.1);
});
test('0.4.95 clothing and umbrellas depend on weather and shelter',()=>{
 const profile=Array.from({length:10},(_,i)=>humanProfile('weather'+i)).find(p=>p.seed%5!==0)!;
 assert.equal(humanWardrobe(profile,{rain:true,cold:true,wind:1},false,false).umbrella,true);
 assert.equal(humanWardrobe(profile,{rain:true,cold:true,wind:1},true,false).umbrella,false);
 assert.equal(humanWardrobe(profile,{rain:true,cold:true,wind:1},false,true).umbrella,false);
 assert.equal(humanWardrobe(profile,{rain:false,cold:true,wind:1},false,false).coat,true);
});
test('0.4.96 spatial crowd sound is capped, attenuated, panned and deterministic',()=>{
 const people=Array.from({length:30},(_,i)=>({...person('p'+i,1+i*.2),moving:true}));people.push({...person('floor',0),moving:true,y:8});
 const sounds=humanSoundSources({x:0,progress:0,y:0,yaw:0},people,1);
 assert.equal(sounds.length,6);assert.ok(sounds.every(s=>s.pan>0&&s.id!=='floor'));assert.ok(sounds[0].gain>sounds.at(-1)!.gain);
 assert.deepEqual(humanVoiceLine('p0',8),humanVoiceLine('p0',8));
 for(const k of ['steps','luggage','murmur'] as const){const s=humanSoundSamples(k,16000);assert.ok(s.length>2000);assert.ok(s.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));assert.ok(s.some(v=>Math.abs(v)>.001));}
});
test('0.4.97 a bounded, shared instanced crowd preserves LOD and rebases positions',()=>{
 const people=Array.from({length:300},(_,i)=>({...person('many'+i,(i%25)-12,Math.floor(i/25)*3),moving:i%2===0}));
 const b=crowdBudget('ultra'),selected=selectCrowd(people,view);assert.ok(selected.length<=b.near+b.medium+b.far);
 const scene=new THREE.Scene(),model=new PedestrianModels(scene);model.update(people,0,view);
 assert.ok(model.stats.near<=b.near&&model.stats.medium<=b.medium&&model.stats.far<=b.far);assert.ok(model.stats.instances>0);
 const objects=scene.children.length;model.update(people,500,{...view,time:.05});assert.equal(scene.children.length,objects);
 for(const child of scene.children){const m=child as THREE.InstancedMesh;assert.ok(m.count<=m.instanceMatrix.count);for(let i=0;i<m.count*16;i++)assert.ok(Number.isFinite(m.instanceMatrix.array[i]));}
 model.update([],500,{...view,time:.1});assert.equal(model.stats.instances,0);
});
test('0.4.97 existing 0.4.87 saves and 0.4.97 saves validate',()=>{
 const s:GameSave={schema:1,version:'0.4.87',mode:'car',car:{x:4,progress:100,y:.75,yaw:0,kind:'car',fuel:30,health:90,temperature:85,distance:250,doubleDecker:false,articulated:false},time:20,tripCount:3};
 assert.deepEqual(parseSave(JSON.stringify(s)),s);assert.ok(parseSave(JSON.stringify({...s,version:'0.4.97'})));
});
test('0.4.97 concourses have additional collision-surveyed walkers',async()=>{
 const {city}=await import('../src/core/city.ts'),{cityStation}=await import('../src/core/city-station.ts');
 const {stationHallPeople}=await import('../src/traffic/station-passengers.ts');
 const {stationWalkAt,stationWalkWorld}=await import('../src/core/station-walking.ts');
 const station=cityStation(city(0,-1)),world=stationWalkWorld(station);
 for(const t of [0,5,12,30,44]){
   const people=stationHallPeople(station,t,720);assert.ok(people.length>=7);
   for(const p of people)assert.ok(stationWalkAt(world,{...p,y:0,pitch:0}));
 }
});
test('distance samples held for 100 ms still produce realistic running speeds',()=>{
 const p={...person('runner'),moving:true},s=newHumanMotion(p,0);let state=s;
 for(let i=1;i<=180;i++){
   if(i%6===0)p.progress+=.245;
   state=updateHumanMotion(state,p,i/60,i);
 }
 assert.ok(state.speed>2.2&&state.speed<2.8);
});
