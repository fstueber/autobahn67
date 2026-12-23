import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {Pedestrian} from '../traffic/pedestrians.ts';
import {humanConversations} from '../traffic/human-conversations.ts';
import {humanProfile,humanWardrobe,type HumanProfile,type HumanWeather} from '../core/human-profile.ts';
import {HUMAN_HEIGHT,humanPose,newHumanMotion,updateHumanMotion,type HumanMotionState,type HumanPose,type GaitLeg} from '../core/human-motion.ts';
import {clothTorso,hairCap,humanHead,humanSurface,limbGeometry,sectionGeometry} from './human-geometry.ts';

type Detail='near'|'medium'|'far';
export interface CrowdView {x:number;progress:number;y:number;time:number;quality:string;weather:HumanWeather}
export interface CrowdBudget {near:number;medium:number;far:number;nearDistance:number;mediumDistance:number;range:number}
export function crowdBudget(quality:string):CrowdBudget{
  return quality==='low'?{near:4,medium:14,far:48,nearDistance:7,mediumDistance:24,range:75}:
    (quality==='medium'||quality==='balanced')?{near:10,medium:28,far:72,nearDistance:11,mediumDistance:38,range:105}:
    quality==='ultra'?{near:24,medium:52,far:112,nearDistance:19,mediumDistance:58,range:150}:
    {near:16,medium:40,far:96,nearDistance:15,mediumDistance:48,range:125};
}
export function selectCrowd(people:readonly Pedestrian[],view:CrowdView,previous:ReadonlyMap<string,Detail>=new Map()){
  const b=crowdBudget(view.quality),unique=new Map<string,Pedestrian>(),chosen:{person:Pedestrian;detail:Detail;distance:number}[]=[];
  for(const p of people)if(Number.isFinite(p.x)&&Number.isFinite(p.progress)&&Number.isFinite(p.y??0)&&Number.isFinite(p.yaw)&&!unique.has(p.id))unique.set(p.id,p);
  const candidates=[...unique.values()].map(person=>({person,distance:Math.hypot(person.x-view.x,person.progress-view.progress,(person.y??0)+.9-view.y)}))
    .filter(c=>c.distance<b.range).sort((a,b)=>a.distance-b.distance||a.person.id.localeCompare(b.person.id));
  const counts={near:0,medium:0,far:0};
  for(const c of candidates){
    const was=previous.get(c.person.id),near=b.nearDistance+(was==='near'?2:0),medium=b.mediumDistance+(was==='medium'?4:0);
    const detail:Detail|undefined=c.distance<near&&counts.near<b.near?'near':c.distance<medium&&counts.medium<b.medium?'medium':counts.far<b.far?'far':undefined;
    if(detail){counts[detail]++;chosen.push({...c,detail});}
  }
  return chosen;
}
interface Batch {mesh:THREE.InstancedMesh;used:number;capacity:number}
interface PersonState {profile:HumanProfile;motion:HumanMotionState;detail:Detail}
type Part=(name:string,parent:THREE.Matrix4,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,rx?:number,ry?:number,rz?:number)=>void;
const black=0x201e1c,metalGray=0x777e83,lipTone=new THREE.Color(0x9a4e47);
const paletteColor=new THREE.Color();
/** A single shared crowd renderer. Organic meshes are articulated through a
 * hierarchical joint rig, with separate fixed-budget instanced detail tiers.
 * All people share geometry, textures and draw calls, not per-person meshes. */
export class PedestrianModels {
  private readonly batches=new Map<string,Batch>();
  private readonly states=new Map<string,PersonState>();
  private readonly previous=new Map<string,Detail>();
  private readonly root=new THREE.Matrix4();
  private readonly torso=new THREE.Matrix4();
  private readonly head=new THREE.Matrix4();
  private readonly joint=new THREE.Matrix4();
  private readonly elbow=new THREE.Matrix4();
  private readonly hand=new THREE.Matrix4();
  private readonly inverseRoot=new THREE.Matrix4();
  private readonly wristRight=new THREE.Vector3();
  private readonly wristLeft=new THREE.Vector3();
  private readonly local=new THREE.Matrix4();
  private readonly v=new THREE.Vector3();
  private readonly scale=new THREE.Vector3();
  private readonly q=new THREE.Quaternion();
  private readonly e=new THREE.Euler(0,0,0,'YXZ');
  private frame=0;
  readonly stats={near:0,medium:0,far:0,instances:0,batches:0};
  visiblePeople:readonly Pedestrian[]=[];
  constructor(scene:THREE.Scene){
    const skin=humanSurface('skin'),fabric=humanSurface('cloth'),hair=humanSurface('hair');
    const skinMat=new THREE.MeshStandardMaterial({...skin,normalScale:new THREE.Vector2(.075,.075),roughness:.72});
    const clothMat=new THREE.MeshStandardMaterial({...fabric,normalScale:new THREE.Vector2(.095,.095),roughness:.92});
    const hairMat=new THREE.MeshStandardMaterial({...hair,normalScale:new THREE.Vector2(.12,.12),roughness:.64});
    const matte=new THREE.MeshStandardMaterial({roughness:.83});
    const glossy=new THREE.MeshStandardMaterial({roughness:.37,metalness:.1});
    const canopyMat=new THREE.MeshStandardMaterial({roughness:.82,side:THREE.DoubleSide});
    const add=(name:string,geometry:THREE.BufferGeometry,material:THREE.Material,capacity:number,shadow=false)=>{
      const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.castShadow=shadow;mesh.receiveShadow=true;
      mesh.name='crowd:'+name;scene.add(mesh);this.batches.set(name,{mesh,used:0,capacity});
    };
    const oval=new THREE.SphereGeometry(.5,16,12),midOval=new THREE.SphereGeometry(.5,9,7),farOval=new THREE.SphereGeometry(.5,6,5);
    const bevel=new RoundedBoxGeometry(1,1,1,2,.12),smallBox=new THREE.BoxGeometry(1,1,1);
    add('head',humanHead(),skinMat,24,true);add('head-m',humanHead(0),matte,52);
    add('skin',oval,skinMat,24*24,true);add('skin-m',midOval,matte,52*6);
    add('small',oval,matte,24*32);add('shine',oval,glossy,24*12);
    add('cloth',bevel,clothMat,24*14,true);add('joint',oval,clothMat,24*14,true);add('joint-m',midOval,matte,52*6);
    add('pelvis',sectionGeometry([[-.17,.103,.08,.005],[-.10,.159,.119,.012],[-.025,.168,.120,.008],[.043,.152,.110,.008],[.059,.148,.106,.007]],28,3),clothMat,24,true);
    add('pelvis-m',sectionGeometry([[-.17,.103,.08,.005],[-.10,.159,.119,.012],[.043,.152,.110,.008],[.059,.148,.106,.007]],12,1),matte,52);
    add('neck',sectionGeometry([[0,.046,.048,.004],[.035,.045,.045,.004],[.068,.047,.046,.003],[.104,.050,.052,0]],24,3),skinMat,24);
    add('neck-m',sectionGeometry([[0,.044,.048],[.104,.049,.051]],12,1),matte,52);add('detail',smallBox,matte,24*32);
    add('detail-m',smallBox,matte,52*8);
    add('torso',clothTorso(),clothMat,24,true);add('coat',clothTorso(1,true),clothMat,24,true);
    add('torso-m',clothTorso(0),matte,52);
    add('skirt',sectionGeometry([[-.31,.228,.145],[-.15,.202,.137],[.02,.16,.11],[.08,.14,.10]],24,3),clothMat,24,true);
    add('skirt-m',sectionGeometry([[-.31,.228,.145],[.02,.16,.11],[.08,.14,.10]],12,1),matte,52);
    for(const k of ['thigh','shin','arm','forearm'] as const){
      add(k,limbGeometry(1,k),clothMat,24*2,true);add(k+'-m',limbGeometry(0,k),matte,52*2);
    }
    add('bare-arm',limbGeometry(1,'forearm'),skinMat,24*2,true);
    for(const style of ['short','swept','curly','bob','ponytail'] as const)add('hair-'+style,hairCap(style),hairMat,24,true);
    add('hair-m',hairCap('short',0),matte,52);
    add('shoe',sectionGeometry([[-.5,.43,.46],[-.39,.49,.50],[-.08,.46,.49],[.23,.38,.35,.08],[.48,.23,.22,.11],[.50,.02,.02,.11]],24,2),glossy,24*2,true);add('shoe-m',midOval,matte,52*2);
    add('sole',bevel,matte,24*2);
    add('canopy',sectionGeometry([[0,.54,.54],[.06,.53,.53],[.18,.40,.40],[.27,.12,.12],[.28,.001,.001]],12,2),canopyMat,24);
    add('canopy-m',sectionGeometry([[0,.54,.54],[.18,.39,.39],[.28,.001,.001]],8,1),canopyMat,52);
    add('far',farOval,matte,112*4);add('far-box',smallBox,matte,112*6);
    // Keep an explicit marker for the closed-mouth skin rim and the open mouth;
    // all materials are shared and per-instance tint is maintained by Three.
  }
  private transform(out:THREE.Matrix4,parent:THREE.Matrix4|undefined,x:number,y:number,z:number,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    this.e.set(rx,ry,rz,'YXZ');this.q.setFromEuler(this.e);this.v.set(x,y,z);this.scale.set(sx,sy,sz);
    out.compose(this.v,this.q,this.scale);if(parent)out.premultiply(parent);return out;
  }
  private part:Part=(name,parent,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0)=>{
    const b=this.batches.get(name);if(!b||b.used>=b.capacity)return;
    this.transform(this.local,parent,x,y,z,sx,sy,sz,rx,ry,rz);
    b.mesh.setMatrixAt(b.used,this.local);b.mesh.setColorAt(b.used,paletteColor.setHex(color));b.used++;
  };
  private leg(parent:THREE.Matrix4,l:GaitLeg,side:number,profile:HumanProfile,medium:boolean){
    const part=this.part,s=medium?'-m':'',x=side*.099*profile.build;
    const seg=(key:string,ay:number,az:number,by:number,bz:number,r:number)=>{
      const dy=by-ay,dz=bz-az,len=Math.hypot(dy,dz);
      part(key+s,parent,x,ay,az,r,len+.017,r*.98,profile.trousers,Math.atan2(-dz,-dy));
    };
    seg('thigh',l.hipY,l.hipZ,l.kneeY,l.kneeZ,.077*profile.build);
    part('joint'+s,parent,x,l.kneeY,l.kneeZ,.123*profile.build,.145,.126*profile.build,profile.trousers);
    seg('shin',l.kneeY,l.kneeZ,l.ankleY,l.ankleZ,.063*profile.build);
    part('shoe'+s,parent,x,l.ankleY-.028,l.ankleZ-.055,.125,.095,.244,profile.shoes,l.footPitch);
    if(!medium)part('sole',parent,x,l.ankleY-.065,l.ankleZ-.055,.121,.018,.227,0x353639,l.footPitch);
  }
  private upper(part:Part,profile:HumanProfile,p:Pedestrian,pose:HumanPose,weather:HumanWeather,medium:boolean){
    const wardrobe=humanWardrobe(profile,weather,!!p.sheltered||!!p.attached||!!p.boarding,!!p.seated),coat=wardrobe.coat;
    const cloth=p.color,build=profile.build,shoulder=profile.shoulders,skin=profile.skin,hair=profile.hair;
    const s=medium?'-m':'',oval=medium?'skin-m':'skin',small=medium?'skin-m':'small',detail=medium?'detail-m':'detail';
    const torso=this.transform(this.torso,this.root,0,pose.hip,pose.hipZ,1,1,1,-pose.lean,0,pose.sway);
    part(medium?'torso-m':coat?'coat':'torso',torso,0,0,0,build*shoulder,1+pose.breath,build,cloth);
    // hips and lower garment, overlapping joints rather than visible gaps.
    part('pelvis'+s,torso,0,0,0,build,1,build,profile.trousers);
    if(profile.outfit==='dress'&&!p.seated&&!coat)part('skirt'+s,torso,0,0,0,build,1,build,cloth);
    if(coat&&!medium){
      part(detail,torso,0,.24,-.115*build,.011,.44,.009,black);
    }
    if(!medium){
      // collars, lapels, cuffs, pocket seams and knitted scarf.
      part('cloth',torso,-.035,.467,-.045,.055,.095,.025,profile.outfit==='business'?0xe0ded4:cloth,.1,0,-.38);
      part('cloth',torso,.035,.467,-.045,.055,.095,.025,profile.outfit==='business'?0xe0ded4:cloth,.1,0,.38);
      if(profile.outfit==='business'){part(detail,torso,0,.34,-.105,.035,.23,.014,0x404d60);part(detail,torso,0,.455,-.064,.038,.045,.02,0x404d60);}
      for(const y of [.14,.23,.32])if(coat||profile.outfit==='business')part('small',torso,0,y,-.119*build,.015,.015,.012,0x252b30);
      part(detail,torso,-.09,.29,-.106*build,.079,.014,.006,0x596068);
      if(profile.outfit==='sport')part(detail,torso,.09,.345,-.106*build,.064,.021,.006,0xd7e2e7);
    }
    part('neck'+s,torso,0,.464,0,1,1,1,skin);
    if(wardrobe.scarf)part(medium?'detail-m':'cloth',torso,0,.526,0,.145,.105,.15,0x9b514d);
    const head=this.transform(this.head,torso,0,.540,0,profile.face,profile.age==='child'?1.09:1,profile.face,pose.headPitch,pose.headYaw,0);
    part('head'+s,head,0,0,0,1,1,1,skin);
    if(profile.hairStyle!=='bald'){
      part(medium?'hair-m':'hair-'+profile.hairStyle,head,0,0,0,1,1,1,hair);
      if(!medium&&profile.hairStyle==='ponytail')part('small',head,0,.082,.107,.081,.19,.075,hair,.20);
    }
    if(!medium){
      for(const d of [-1,1]){
        // Pinna and concha; eyes are recessed in the sculpted orbital sockets.
        part('skin',head,d*.085,.113,.002,.024,.048,.030,skin,0,d*.22,d*.10);
        part('small',head,d*.093,.116,-.005,.009,.026,.015,0x9a6b55);
        part('small',head,d*.036,.139,-.075,.026,.012*pose.blink,.011,0xe2ddd5);
        part('shine',head,d*.036,.139,-.0815,.012,.010*pose.blink,.004,profile.eyes);
        part('small',head,d*.036,.139,-.085,.006,.006*pose.blink,.003,0x161b1f);
        part('small',head,d*.037,.155,-.074,.035,.004,.005,hair,0,0,d*.10);
        part('skin',head,d*.036,.145,-.079,.030,.004,.007,skin);
        if(profile.glasses){part(detail,head,d*.036,.150,-.092,.038,.004,.004,0x272d32);part(detail,head,d*.036,.127,-.092,.038,.004,.004,0x272d32);part(detail,head,d*.055,.139,-.092,.004,.026,.004,0x272d32);part(detail,head,d*.017,.139,-.092,.004,.026,.004,0x272d32);}
        if(profile.beard)part('small',head,d*.020,.055,-.065,.044,.010,.018,hair);
        // subtle nostrils, not large protruding hemispheres.
        part('small',head,d*.012,.076,-.101,.007,.003,.006,0x705048);
      }
      if(profile.glasses)part(detail,head,0,.142,-.096,.036,.004,.004,0x272d32);
      const lip=paletteColor.setHex(skin).lerp(lipTone,.34).getHex();
      part('small',head,0,.055,-.072,.043,.007,.010,lip);
      part('small',head,0,.050,-.073,.038,.0025+pose.mouth,.005,0x67423b);
      part('skin',head,0,.044,-.068,.039,.006,.010,lip);
      if(profile.beard)part('small',head,0,.022,-.043,.058,.027,.039,hair);
      if(profile.age==='older'){const crease=paletteColor.setHex(skin).multiplyScalar(.72).getHex();for(const d of [-1,1])part('small',head,d*.041,.12,-.077,.026,.003,.006,crease,0,0,d*.08);part('small',head,0,.173,-.075,.052,.002,.006,crease);}
    }
    this.inverseRoot.copy(this.root).invert();
    for(const side of [-1,1]){
      const armAngle=(side===1?pose.armSwing:-pose.armSwing)+pose.seat*.13;
      const holdUmbrella=wardrobe.umbrella&&side===-1,holdPhone=pose.phone>.05&&side===1,holdSuitcase=p.luggage&&side===1&&!p.seated;
      const upper=holdUmbrella?.42:holdPhone?.98*pose.phone:holdSuitcase?-.21:armAngle+pose.gesture*.36*(side===1?1:0);
      const bend=holdUmbrella?1.46:holdPhone?1.04+pose.phone*.33:holdSuitcase?.13:pose.seat*.93+.17+Math.max(0,armAngle)*.25+pose.gesture*.48;
      const shoulderPoint=this.transform(this.joint,torso,side*.195*build*shoulder,.41,0,1,1,1,upper,0,side*.115);
      part('joint'+s,shoulderPoint,0,-.015,0,.129*build,.155,.133*build,cloth);
      part('arm'+s,shoulderPoint,0,0,0,.066*build,.292,.068*build,cloth);
      const joint=this.transform(this.elbow,shoulderPoint,0,-.281,0,1,1,1,bend);
      const exposed=!coat&&profile.outfit!=='business'&&profile.seed%3!==0;
      part(exposed&&!medium?'skin':'joint'+s,joint,0,0,0,.102*build,.109,.106*build,exposed&&!medium?skin:cloth);
      if(exposed&&!medium)part('bare-arm',joint,0,0,0,.054*build,.262,.056*build,skin);
      else part('forearm'+s,joint,0,0,0,.054*build,.261,.057*build,cloth);
      const hand=this.transform(this.hand,joint,0,-.252,0);
      (side===1?this.wristRight:this.wristLeft).setFromMatrixPosition(hand).applyMatrix4(this.inverseRoot);
      part(oval,hand,0,-.041,-.001,.075,.091,.054,skin);
      if(!medium){
        for(let i=0;i<4;i++)part(oval,hand,(i-1.5)*.014,-.079+(i===0||i===3?.008:0),-.004,.013,.047,.021,skin,.18);
        part(oval,hand,-side*.031,-.032,-.016,.023,.049,.024,skin,0,0,-side*.28);
        if(holdPhone){part('detail',hand,0,-.065,-.047,.070,.137,.012,0x21272f);part('detail',hand,0,-.065,-.039,.061,.118,.004,0x8097ae);}
      }
    }
    if(p.bag){
      part(medium?'detail-m':'cloth',torso,.034,.24,.155,.261,.34,.17,0x51483e);
      if(!medium){part(detail,torso,-.099,.28,-.109,.025,.32,.010,0x494138,.1,0,.06);part(detail,torso,.099,.28,-.109,.025,.32,.010,0x494138,.1,0,-.06);}
    }
    if(!p.seated&&p.luggage){
      const h=this.wristRight,x=h.x+.036,z=h.z+.26,topY=Math.max(.56,h.y-.08);
      part(medium?'detail-m':'cloth',this.root,x,.247,z,.29,.45,.26,0x45535d,.12);
      const length=Math.hypot(topY-.47,h.z-z),angle=Math.atan2(h.z-z,topY-.47);
      for(const d of [-1,1])part(detail,this.root,x+d*.091,(topY+.47)/2,(h.z+z)/2,.018,length+.02,.018,metalGray,angle);
      part(detail,this.root,x,topY,h.z,.21,.028,.030,black);
      if(!medium)for(const d of [-1,1])part('small',this.root,x+d*.091,.045,z+.08,.074,.081,.081,black);
    }
    if(wardrobe.umbrella){
      const tilt=Math.min(.13,Math.max(-.13,weather.wind*.06)),h=this.wristLeft,handleY=h.y-.06,top=1.98;
      part(detail,this.root,h.x,(handleY+top)/2,h.z,.018,Math.max(.5,top-handleY),.018,metalGray,tilt);
      part(medium?'canopy-m':'canopy',this.root,h.x,top,h.z+.035,1,1,1,profile.seed%2===0?0x344c65:0x604c50,tilt);
      if(!medium)part('small',this.root,h.x,top+.282,h.z+.035,.032,.055,.032,black);
    }
  }
  private far(profile:HumanProfile,p:Pedestrian,pose:HumanPose,view:CrowdView){
    const part=this.part,hip=pose.hip,s=profile.build,walk=pose.walk;
    part('far',this.root,0,hip+.26,pose.hipZ,.38*s,.56,.26*s,p.color);
    part('far',this.root,0,hip+.69,pose.hipZ,.18,.24,.19,profile.skin);
    if(profile.hairStyle!=='bald')part('far',this.root,0,hip+.765,pose.hipZ+.02,.19,.13,.20,profile.hair);
    for(const d of [-1,1]){
      const l=d<0?pose.left:pose.right,y=(l.hipY+l.ankleY)/2,z=(l.hipZ+l.ankleZ)/2;
      part('far-box',this.root,d*.098,y,z,.135*s,Math.max(.34,Math.hypot(l.hipY-l.ankleY,l.hipZ-l.ankleZ)),.15*s,profile.trousers,Math.atan2(l.hipZ-l.ankleZ,l.hipY-l.ankleY));
      part('far-box',this.root,d*.229,hip+.23,pose.hipZ,.105,.49,.11,p.color,d*pose.armSwing*.65,0,d*.12);
      if(!p.seated)part('far-box',this.root,d*.098,.055,l.ankleZ-.04,.13,.10,.21,profile.shoes);
    }
    if(humanWardrobe(profile,view.weather,!!p.sheltered||!!p.attached||!!p.boarding,!!p.seated).umbrella)part('far',this.root,-.25,2.1,-.15,1.08,.24,1.08,0x344c65,walk*.06);
  }
  update(people:readonly Pedestrian[],origin:number,view:CrowdView){
    this.frame++;for(const b of this.batches.values())b.used=0;
    this.stats.near=this.stats.medium=this.stats.far=this.stats.instances=this.stats.batches=0;
    const selected=selectCrowd(people,view,this.previous);const current=humanConversations(selected.map(c=>c.person),view.time);this.visiblePeople=current;this.previous.clear();
    for(const [i,{detail}] of selected.entries()){const p=current[i];
      let state=this.states.get(p.id);
      if(!state){state={profile:humanProfile(p.id),motion:newHumanMotion(p,view.time,this.frame),detail};this.states.set(p.id,state);}
      else{state.motion=updateHumanMotion(state.motion,p,view.time,this.frame);state.detail=detail;}
      this.previous.set(p.id,detail);this.stats[detail]++;
      const profile=state.profile,m=state.motion,pose=humanPose(profile,m,p,view.time),height=profile.height/HUMAN_HEIGHT;
      this.transform(this.root,undefined,m.x,m.y+.016,origin-m.progress,height,height,height,p.pitch??0,m.yaw,p.roll??0);
      if(detail==='far')this.far(profile,p,pose,view);
      else{this.leg(this.root,pose.left,-1,profile,detail==='medium');this.leg(this.root,pose.right,1,profile,detail==='medium');this.upper(this.part,profile,p,pose,view.weather,detail==='medium');}
    }
    // Never let a long journey accumulate identities. Keep a little history
    // for LOD crossings and prune in a bounded pass.
    if(this.frame%90===0||this.states.size>512)for(const [id,s] of this.states)if(this.frame-s.motion.lastFrame>100||this.states.size>512&&!this.previous.has(id))this.states.delete(id);
    for(const b of this.batches.values()){
      b.mesh.count=b.used;b.mesh.visible=b.used>0;if(b.used){b.mesh.instanceMatrix.needsUpdate=true;if(b.mesh.instanceColor)b.mesh.instanceColor.needsUpdate=true;this.stats.instances+=b.used;this.stats.batches++;}
    }
  }
}
