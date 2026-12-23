import * as THREE from 'three';
import {passengerDoor} from '../traffic/travel-passengers.ts';
import {paintMaterial} from './realistic-materials.ts';
import {travelRoutes,travelRoutesNear,travelRegion,travelPose,travelSignal,passingExpress,passingBlock,regionalPlatformRoute,airportGateRoutes,airportLocation,airportFacilities,portLocation,networkBuildings,type TravelDriver,type TravelRoute,type TravelKind,type TravelPose,type TravelPoint} from '../core/travel-network.ts';

const cube=new THREE.BoxGeometry(1,1,1);
type Part={x:number;y:number;progress:number;w:number;h:number;l:number;rotation:number;color:number};
const put=(parts:Part[],color:number,x:number,y:number,progress:number,w:number,h:number,l:number,rotation=0)=>parts.push({x,y,progress,w,h,l,rotation,color});
const dummy=new THREE.Object3D();
function batches(parts:Part[],group:THREE.Group){
 const buckets=new Map<number,Part[]>();for(const p of parts){const a=buckets.get(p.color)??[];a.push(p);buckets.set(p.color,a);}
 for(const [color,items] of buckets){const material=new THREE.MeshLambertMaterial({color}),mesh=new THREE.InstancedMesh(cube,material,items.length);
  items.forEach((v,i)=>{dummy.position.set(v.x,v.y,-v.progress);dummy.rotation.set(0,v.rotation,0);dummy.scale.set(v.w,v.h,v.l);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();group.add(mesh);}
}
function segment(parts:Part[],a:TravelPoint,b:TravelPoint,width:number,y:number,color:number,h=.08,offset=0){
 const dx=b.x-a.x,dp=b.progress-a.progress,len=Math.hypot(dx,dp);if(len<.01)return;
 put(parts,color,(a.x+b.x)/2+dp/len*offset,y,(a.progress+b.progress)/2-dx/len*offset,width,h,len+.02,-Math.atan2(dx,dp));
}
const colorFor=(k:TravelKind)=>k==='street-tram'?0xddb53a:k==='metro-cross'?0x397bb0:k==='regional-rail'?0xc33540:k==='taxi'?0xf0cd62:k==='coach'?0x286b85:k==='ferry'?0x287a8a:0xdfebef;
function label(parent:THREE.Group,text:string,x:number,p:number,y:number,width=7,rotation=0){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;
 const ctx=canvas.getContext('2d')!;ctx.fillStyle='#15364b';ctx.fillRect(0,0,768,128);ctx.font='bold 43px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText(text,384,64,740);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,width/6),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));mesh.position.set(x,y,-p);mesh.rotation.y=rotation;parent.add(mesh);
}
const signalGeometry=new THREE.SphereGeometry(.17,10,8);
const signalColors=[0xf7473b,0xffca44,0x49ff83];
const signalMats=signalColors.map(c=>new THREE.MeshBasicMaterial({color:c}));
const signalOff=new THREE.MeshStandardMaterial({color:0x263139,roughness:.65});
function platformBoard(group:THREE.Group,route:TravelRoute,index:number,platform?:1|2){
 const s=platform!==undefined?regionalPlatformRoute(route,platform).stops[index]:route.stops[index],canvas=document.createElement('canvas');canvas.width=512;canvas.height=144;
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3.2,.9),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));mesh.position.set(s.access.x,s.y+2.25,-s.access.progress-3.1);group.add(mesh);
 const board={route,index,platform,canvas,tex,key:''};(group.userData.travelBoards??=[]).push(board);
}
function routeScenery(route:TravelRoute,parts:Part[],group:THREE.Group){
 const rail=route.kind==='regional-rail'||route.kind==='street-tram'||route.kind==='metro-cross',metro=route.kind==='metro-cross';
 const road=route.kind==='coach'||route.kind==='taxi',y=route.stops[0].y;
 if(rail||road)for(const leg of route.legs)for(let i=1;i<leg.length;i++){
  const a=leg[i-1],b=leg[i];
  if(rail){
   if(route.kind!=='street-tram')segment(parts,a,b,metro?10.6:4.2,y-.12,0x939fa1,.22);
   for(const d of [-1,1])segment(parts,a,b,.09,y+.055,0x3e494e,.1,d*.72);
   const length=Math.hypot(a.x-b.x,a.progress-b.progress),n=Math.ceil(length/(metro?3:2.4));
   if(route.kind!=='street-tram')for(let k=0;k<n;k++){const t=k/n;put(parts,0x6a6560,a.x+(b.x-a.x)*t,y+.006,a.progress+(b.progress-a.progress)*t,2.4,.07,.17,-Math.atan2(b.x-a.x,b.progress-a.progress));}
   if(metro){
    for(const d of [-1,1])segment(parts,a,b,.25,y+1.9,0x7d8e98,4,d*5.4);
    segment(parts,a,b,11,y+4.05,0x687984,.3);
    segment(parts,a,b,.17,y+3.85,0xf2f9fb,.11);
   }else if(route.kind==='street-tram'){
    segment(parts,a,b,.045,5.6,0x414d55,.065);
    for(let k=1;k<n;k+=14){const t=k/n,x=a.x+(b.x-a.x)*t,p=a.progress+(b.progress-a.progress)*t;put(parts,0x697980,x,3,p+5,.19,6,.19);put(parts,0x697980,x,5.8,p+2.4,.16,.12,5.2);}
   }
  }else if(road){segment(parts,a,b,4,.038,0x62686c,.025);}
 }
 if(route.bypass){
 const alternate=regionalPlatformRoute(route,route.platform===2?1:2),center=alternate.stops[1];
 for(const leg of alternate.legs)for(let i=1;i<leg.length;i++){
  const a=leg[i-1],b=leg[i];if(Math.abs(a.progress-center.progress)>231||Math.abs(b.progress-center.progress)>231)continue;
  segment(parts,a,b,3.8,-.01,0x939fa1,.15);
  for(const d of [-1,1])segment(parts,a,b,.09,.055,0x3e494e,.1,d*.72);
  for(let k=0,n=Math.ceil(Math.hypot(a.x-b.x,a.progress-b.progress)/2.4);k<n;k++){const f=k/n;put(parts,0x6a6560,a.x+(b.x-a.x)*f,.006,a.progress+(b.progress-a.progress)*f,2.4,.07,.17,-Math.atan2(b.x-a.x,b.progress-a.progress));}
 }
 const side=center.access.x>center.x?1:-1;
 put(parts,0xb5c4c7,center.access.x,.08,center.progress,3,.16,route.length+10);
 put(parts,0xecc85b,center.x+side*1.7,.17,center.progress,.15,.025,route.length+8);
 put(parts,0x899ca5,center.access.x,2.85,center.progress,3.4,.16,14);
 for(const d of [-1,1])put(parts,0x6a7c84,center.access.x,1.4,center.progress+d*5,.14,2.8,.14);
 label(group,'Gleis '+alternate.platform,center.access.x,center.progress+3,2.7,4.2);platformBoard(group,route,1,alternate.platform);
 for(let i=1;i<route.bypass.length;i++){
  const a=route.bypass[i-1],b=route.bypass[i];segment(parts,a,b,3.8,.0,0x939fa1,.15);
  for(const d of [-1,1])segment(parts,a,b,.09,.055,0x3e494e,.1,d*.72);
 }
 // Switch motors at the two branch points, outside the running rail.
 for(const a of route.bypass){
  put(parts,0x687279,a.x+2.1,.19,a.progress,.9,.38,1.3);
  const blade=new THREE.Mesh(cube,new THREE.MeshLambertMaterial({color:0xb8c3c6}));
  blade.position.set(a.x+.72,.11,-a.progress);blade.scale.set(.12,.12,3.8);group.add(blade);
  (group.userData.pointwork??=[]).push({route,blade});
  const signal=new THREE.Group();signal.position.set(a.x-2,0,-a.progress);
  const post=new THREE.Mesh(cube,signalOff);post.position.y=1.5;post.scale.set(.13,3,.13);signal.add(post);
  const housing=new THREE.Mesh(cube,signalOff);housing.position.y=3;housing.scale.set(.4,1.12,.28);signal.add(housing);
  const lights=signalColors.map((_,i)=>{const lamp=new THREE.Mesh(signalGeometry,signalOff);lamp.position.set(0,3.36-i*.36,.18);signal.add(lamp);return lamp;});
  group.add(signal);(group.userData.throughSignals??=[]).push({route,lights});
 }
 const express=passingExpress(route);
 if(express)for(const leg of express.legs)for(let i=1;i<leg.length;i++){
  const a=leg[i-1],b=leg[i];segment(parts,a,b,3.8,0,0x939fa1,.15);
  for(const d of [-1,1])segment(parts,a,b,.09,.055,0x3e494e,.1,d*.72);
  const n=Math.ceil(Math.hypot(a.x-b.x,a.progress-b.progress)/2.4);
  for(let k=0;k<n;k++){const t=k/n;put(parts,0x6a6560,a.x+(b.x-a.x)*t,.006,a.progress+(b.progress-a.progress)*t,2.4,.07,.17,-Math.atan2(b.x-a.x,b.progress-a.progress));}
 }
 }
 for(const s of route.stops){
  const access=s.access,p=s.progress,x=s.x;
  if(rail){
   const signX=route.kind==='street-tram'?s.x:s.x+(s.access.x>=s.x?1:-1)*1.8;
   const signP=route.kind==='street-tram'?s.progress+4:s.progress+route.length/2+6;
   const signal=new THREE.Group();signal.position.set(signX,s.y,-signP);
   const pole=new THREE.Mesh(cube,signalOff);pole.position.y=1.5;pole.scale.set(.12,3,.12);signal.add(pole);
   const housing=new THREE.Mesh(cube,signalOff);housing.position.y=3;housing.scale.set(.40,1.12,.28);signal.add(housing);
   const lights=signalColors.map((_,i)=>{const light=new THREE.Mesh(signalGeometry,signalOff);light.position.set(0,3.36-i*.36,.18);signal.add(light);return light;});
   group.add(signal);(group.userData.travelSignals??=[]).push({route,lights});platformBoard(group,route,route.stops.indexOf(s),route.bypass&&route.stops.indexOf(s)===1?route.platform??1:undefined);
  }
  if(metro){
   put(parts,0xc3cbd0,x+3.2,y-.10,p,3.8,.2,route.length+9);put(parts,0xecc85b,x+1.45,y+.025,p,.14,.05,route.length+9);
   put(parts,0x336a8e,access.x,1.4,access.progress+.95,2.4,2.8,.22);
   label(group,'U · '+s.name,access.x,access.progress+.8,2.4,4);
   label(group,'U · '+s.name,x+4.7,p,y+2.6,5,Math.PI/2);
  }else{
   if(route.kind==='regional-rail'){const side=access.x>x?1:-1;put(parts,0xb5c4c7,x+side*3.1,.08,p,3,.16,route.length+10);put(parts,0xecc85b,x+side*1.7,.17,p,.15,.025,route.length+8);}
   if(route.kind==='street-tram'||route.kind==='coach'||route.kind==='regional-rail'){
    put(parts,0x899ca5,access.x,2.85,access.progress,3.4,.16,route.kind==='regional-rail'?14:5.8);
    for(const d of [-1,1])put(parts,0x6a7c84,access.x,1.4,access.progress+d*2.6,.14,2.8,.14);
    put(parts,0x68838f,access.x,.42,access.progress,1.1,.22,2.6);
   }
   put(parts,colorFor(route.kind),access.x,1.35,access.progress+2.5,.15,2.7,.15);
   label(group,(route.bypass&&route.stops.indexOf(s)===1?'Gleis '+(route.platform??1)+' · ':'')+route.name+' · '+s.name,access.x,access.progress+2.5,2.85,route.kind==='regional-rail'?10:6);
  }
 }
}
/** Original simple cabin meshes: transparent windows, openable double doors,
 * seats, wheel/bogie silhouettes, ferry deck and aircraft wings. */
class TravelVehicle{
 readonly body=new THREE.Group();
 private readonly panels:{mesh:THREE.Mesh;z:number;split:number}[]=[];
 private readonly gangway?:THREE.Mesh;
 private readonly vehicleRamp?:THREE.Mesh;
 private readonly route:TravelRoute;
 private landingGear:THREE.Group|undefined;private pushback:THREE.Group|undefined;private wake:THREE.Mesh|undefined;
 constructor(route:TravelRoute){
  this.route=route;
  const kind=route.kind,w=route.width,L=route.length,paint=colorFor(kind),
   ferry=kind==='ferry',plane=kind==='airplane',taxi=kind==='taxi',rail=kind==='street-tram'||kind==='regional-rail'||kind==='metro-cross';
  const low=ferry?1.1:plane?.85:.22,H=taxi?1.62:ferry?3.7:plane?3.25:2.82;
  const parts:Part[]=[];
  // World-local z sign is handled by the shared batching helper.
  const part=(c:number,x:number,y:number,z:number,ww:number,hh:number,ll:number)=>put(parts,c,x,y,-z,ww,hh,ll);
  part(paint,0,low-.14,0,w,.3,L);
  part(paint,0,H,0,w,.2,L);
  for(const s of [-1,1]){
   const X=s*(w/2-.055);
   // Continuous lower sill and high window pillars, interrupted by access doors.
   const doors=taxi?[0]:[-L*.28,L*.25];
   const cuts=[-L/2,...doors.flatMap(z=>[z-.8,z+.8]),L/2];
   for(let i=1;i<cuts.length;i++){const a=cuts[i-1],b=cuts[i];if(i%2===0)continue;part(paint,X,low+.32,(a+b)/2,.12,.64,b-a);part(paint,X,H-.23,(a+b)/2,.14,.25,b-a);}
   const glassMat=new THREE.MeshBasicMaterial({color:0xb2d9e7,transparent:true,opacity:.27,depthWrite:false}),solidMat=new THREE.MeshLambertMaterial({color:paint});
   for(let z=-L/2+.5;z<L/2-.2;z+=taxi?1.3:2){
    if(doors.some(a=>Math.abs(a-z)<1.1))continue;
    const window=new THREE.Mesh(cube,glassMat);window.position.set(X,(low+.65+H-.35)/2,z);window.scale.set(.04,Math.max(.25,H-low-1),taxi?1.15:1.75);this.body.add(window);
    part(paint,X,(low+H)/2,z+.9,.12,H-low,.095);
    if(!taxi){part(0x456682,s*(w/2-.52),low+.42,z,.68,.18,.72);part(0x456682,s*(w/2-.52),low+.75,z+.34,.68,.7,.13);}
   }
   for(const d of doors)for(const split of [-1,1]){
    const panel=new THREE.Mesh(cube,glassMat);const z=d+split*.4;panel.position.set(X,low+(H-low)/2,z);panel.scale.set(.12,H-low-.15,.8);this.body.add(panel);this.panels.push({mesh:panel,z,split});
   }
   if(!ferry&&!plane)for(const z of [-L*.31,L*.31]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(rail?.4:.39,rail?.4:.39,.22,12),new THREE.MeshLambertMaterial({color:0x252a30}));wheel.rotation.z=Math.PI/2;wheel.position.set(s*(w/2-.27),.37,z);this.body.add(wheel);}
  }
  for(const d of [-1,1]){
   part(paint,0,low+.34,d*L/2,w,.68,.16);part(paint,0,H-.22,d*L/2,w,.32,.16);
   const win=new THREE.Mesh(cube,new THREE.MeshBasicMaterial({color:0xb9d8e3,transparent:true,opacity:.3,depthWrite:false}));win.position.set(0,(low+H)/2,d*L/2);win.scale.set(w-.21,H-low-.8,.05);this.body.add(win);
   part(d===-1?0xfff0d7:0xd43f3f,w*.31,low+.35,d*(L/2+.1),.3,.22,.07);
   part(d===-1?0xfff0d7:0xd43f3f,-w*.31,low+.35,d*(L/2+.1),.3,.22,.07);
  }
  if(rail){part(0x36434a,0,.13,-L*.26,1.9,.45,3);part(0x36434a,0,.13,L*.26,1.9,.45,3);}
  if(kind==='street-tram'){part(0x535f64,0,H+.4,0,.3,.7,1.8);}
  if(taxi){part(0xf0cf65,0,H+.17,0,.65,.25,.3);}
  if(plane){
   const wingMat=paintMaterial(0xd7e0e5),engineMat=paintMaterial(0x657a89);
   for(const d of [-1,1]){
    const shape=new THREE.Shape();shape.moveTo(0,-3);shape.lineTo(d*13,1.2);shape.lineTo(d*13,2.5);shape.lineTo(0,4);shape.closePath();
    const wing=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.20,bevelEnabled:false}),wingMat);wing.rotation.x=-Math.PI/2;wing.position.set(0,low+.04,2);this.body.add(wing);
    const engine=new THREE.Mesh(new THREE.CylinderGeometry(.82,.93,3.8,20),engineMat);engine.rotation.x=Math.PI/2;engine.position.set(d*5.8,low-.32,1);this.body.add(engine);
   }
   part(0xabc4d0,0,low+.15,L*.40,10,.22,3);part(0x315e80,0,H+1.8,L*.39,.3,3.4,4);
   this.landingGear=new THREE.Group();this.body.add(this.landingGear);
   const rubber=new THREE.MeshStandardMaterial({color:0x242a2c,roughness:.88}),metalGear=new THREE.MeshStandardMaterial({color:0x8b9aa2,metalness:.4,roughness:.5});
   for(const [x,z] of [[0,-L*.35],[-w*.38,L*.10],[w*.38,L*.10]]){
    const strut=new THREE.Mesh(cube,metalGear);strut.position.set(x,.44,z);strut.scale.set(.12,.75,.12);this.landingGear.add(strut);
    for(const d of [-1,1]){const tyre=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.18,16).rotateZ(Math.PI/2),rubber);tyre.position.set(x+d*.18,.26,z);this.landingGear.add(tyre);}
   }
   this.pushback=new THREE.Group();const tugPart=(x:number,y:number,z:number,w:number,h:number,l:number,c:number)=>{const mesh=new THREE.Mesh(cube,new THREE.MeshLambertMaterial({color:c}));mesh.position.set(x,y,z);mesh.scale.set(w,h,l);this.pushback!.add(mesh);};
   tugPart(0,.52,-L/2-3.3,2.2,1.05,3,0xe1b754);tugPart(0,1.13,-L/2-3.9,1.7,.58,1.1,0x567180);tugPart(0,.26,-L/2-1.6,.2,.17,2,0x697b7d);
   this.body.add(this.pushback);
   const nose=new THREE.Mesh(new THREE.SphereGeometry(1,20,10),wingMat);nose.scale.set(w*.49,(H-low)*.48,2.35);nose.position.set(0,(low+H)/2,-L/2-1.6);this.body.add(nose);
  }
  if(ferry){
   const wakeMaterial=new THREE.MeshBasicMaterial({color:0xbce7ed,transparent:true,opacity:.26,depthWrite:false,side:THREE.DoubleSide});
   this.wake=new THREE.Mesh(new THREE.PlaneGeometry(6,25),wakeMaterial);this.wake.rotation.x=-Math.PI/2;this.wake.position.set(0,.1,L/2+12.5);this.body.add(this.wake);
   const hull=new THREE.Mesh(new THREE.CapsuleGeometry(w/2,L-w,5,14),paintMaterial(0x324d5d));hull.rotation.x=Math.PI/2;hull.scale.set(1,1,.18);hull.position.y=.43;this.body.add(hull);
   // Open upper vehicle deck with marked bays; lower passenger cabin unchanged.
   part(0x657178,0,H+.14,-L*.06,w+.35,.28,L*.73);
   for(const d of [-1,1])for(const z of [-8,-2,4,10])part(0xf3d78b,d*1.6,H+.295,z,2.7,.025,.10);
   part(0xf5eddb,0,H+.7,L*.40,3,1.1,3);part(0x52646c,0,H+1.4,L*.40,.85,1.8,.85);
   for(const d of [-1,1]){part(0xd8dfe0,d*(w/2-.10),H+.50,0,.08,.08,L*.72);for(let z=-L*.3;z<L*.35;z+=2)part(0xd8dfe0,d*(w/2-.10),H+.13,z,.08,.4,.08);}
  }
  batches(parts,this.body);
  if(ferry){this.vehicleRamp=new THREE.Mesh(cube,new THREE.MeshStandardMaterial({color:0x858f92,roughness:.7,metalness:.18}));this.vehicleRamp.visible=false;this.body.add(this.vehicleRamp);}
  if(plane||ferry){this.gangway=new THREE.Mesh(cube,new THREE.MeshStandardMaterial({color:0x9ca9ad,roughness:.7,metalness:.18}));this.gangway.visible=false;this.body.add(this.gangway);}
  // Original cabin details, clear of the aisle; textured seats on bus/rail are handled by their separate models.
  const metal=new THREE.MeshStandardMaterial({color:0xc2c9ca,roughness:.45,metalness:.4});
  if(!taxi)for(const d of [-1,1]){
   const rail=new THREE.Mesh(cube,metal);rail.position.set(d*(w/2-.38),H-.20,0);rail.scale.set(.13,.065,L*.82);this.body.add(rail);
   if(!plane&&!ferry)for(let z=-L*.36;z<L*.4;z+=8){const pole=new THREE.Mesh(cube,metal);pole.position.set(d*.55,(H+low)/2,z);pole.scale.set(.048,H-low-.15,.048);this.body.add(pole);}
  }
 }
 update(p:TravelPose,origin:number){
  this.body.position.set(p.x,p.y,origin-p.progress);this.body.rotation.set(p.pitch??0,p.yaw,0,'YXZ');if(this.wake){this.wake.visible=p.speed>.2;this.wake.scale.set(1,p.speed/8,1);}if(this.landingGear)this.landingGear.visible=p.y<12;if(this.pushback)this.pushback.visible=p.flightPhase==='pushback'||p.flightPhase==='gate'&&p.seconds<8;for(const panel of this.panels)panel.mesh.position.z=panel.z+panel.split*.76*p.doors;
  if(this.vehicleRamp){
   this.vehicleRamp.visible=p.stop!==undefined&&p.doors>.15;
   if(this.vehicleRamp.visible&&p.stop!==undefined){
    this.body.updateMatrixWorld(true);const port=portLocation(this.route.region),s=this.route.stops[p.stop],from=this.body.worldToLocal(new THREE.Vector3(port.x+8,.12,origin-s.progress)),to=new THREE.Vector3(0,4,-4),delta=to.clone().sub(from);
    this.vehicleRamp.position.copy(from.clone().add(to).multiplyScalar(.5));this.vehicleRamp.scale.set(3.2,.19,delta.length());this.vehicleRamp.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),delta.normalize());
   }
  }
  if(this.gangway){this.gangway.visible=p.stop!==undefined&&p.doors>.15;if(this.gangway.visible&&p.stop!==undefined){
   const a=this.route.stops[p.stop].access,d=passengerDoor(this.route,p,a),low=this.route.kind==='ferry'?1.1:.85;
   this.body.updateMatrixWorld(true);
   const from=this.body.worldToLocal(new THREE.Vector3(a.x,a.y+.07,origin-a.progress)),to=this.body.worldToLocal(new THREE.Vector3(d.x,p.y+low,origin-d.progress)),delta=to.clone().sub(from);
   this.gangway.position.copy(from.clone().add(to).multiplyScalar(.5));this.gangway.scale.set(1.25,.13,delta.length());this.gangway.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),delta.normalize());
  }}
 }
 dispose(){disposeGroup(this.body);}
}
function disposeGroup(group:THREE.Group){
 const materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>();
 group.traverse(o=>{if(o instanceof THREE.Mesh){if(o instanceof THREE.InstancedMesh)o.dispose();if(o.geometry!==cube&&o.geometry!==signalGeometry)geometries.add(o.geometry);for(const mat of Array.isArray(o.material)?o.material:[o.material])materials.add(mat);}});
 for(const geom of geometries)geom.dispose();for(const mat of materials){if(mat===signalOff||signalMats.includes(mat as THREE.MeshBasicMaterial))continue;if('map' in mat&&mat.map instanceof THREE.Texture)mat.map.dispose();mat.dispose();}
}
export class TravelWorldRenderer{
 visibleCabins:readonly {r:TravelRoute;pose:TravelPose}[]=[];
 private region=Infinity;
 private groups=new Map<number,THREE.Group>();
 private vehicles=new Map<string,TravelVehicle>();
 private readonly scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 update(p:number,x:number,origin:number,time:number,active?:TravelRoute,driver?:TravelDriver,requested?:TravelRoute){
  const region=travelRegion(p);if(region!==this.region){
   this.region=region;const ids=new Set([region-1,region,region+1]);
   for(const [id,g] of this.groups)if(!ids.has(id)){this.scene.remove(g);disposeGroup(g);this.groups.delete(id);}
   for(const id of ids)if(!this.groups.has(id)){const group=new THREE.Group(),parts:Part[]=[];
    for(const b of networkBuildings(id))put(parts,b.color,b.x,b.y,b.progress,b.width,b.height,b.length,b.yaw);
    for(const r of [...travelRoutes(id),...airportGateRoutes(id)])routeScenery(r,parts,group);
    const airportPos=airportLocation(id),service=new THREE.Group();
    for(const [x,y,z,w,h,l,c] of [[0,.5,0,2.2,1,3,0xf5c761],[0,1.1,-.8,1.7,.6,1,0x5b7581],[0,.65,3,1.9,.8,2.6,0xd7d5be],[0,.65,6,1.9,.8,2.6,0xd7d5be]]){
      const m=new THREE.Mesh(cube,new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);m.scale.set(w,h,l);service.add(m);
    }
    group.add(service);group.userData.apronService={service,id};
    for(const f of airportFacilities(id))label(group,f.name.toUpperCase(),f.x,f.progress+1.5,2.8,5.4);
    const port=portLocation(id);
    const water=new THREE.Mesh(new THREE.PlaneGeometry(130,1100),new THREE.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`varying vec2 coord;uniform float time;void main(){float a=sin(coord.x*125.0+coord.y*310.0+time*1.6);float b=sin(coord.x*210.0-coord.y*240.0-time*1.2);float w=pow(max(0.0,a*b),5.0);gl_FragColor=vec4(mix(vec3(.12,.32,.40),vec3(.50,.73,.77),w*.35),1.0);}`}));
    water.rotation.x=-Math.PI/2;water.position.set(port.x-80,.094,-port.progress);group.add(water);group.userData.water=water;
    for(const d of [-1,1])label(group,'Pkw · CAR FERRY',port.x+7,port.progress+d*420+4,2.8,8);
    const airport=networkBuildings(id).find(b=>b.id.includes('airport-terminal-roof'));if(airport)label(group,'AIRPORT · TERMINAL A / B',airport.x,airport.progress-airport.length/2-.1,4.7,12);
    const harbour=networkBuildings(id).find(b=>b.id.includes('harbour-terminal-roof'));if(harbour)label(group,'HAFEN · FÄHRE',harbour.x,harbour.progress-harbour.length/2-.1,4.7,10);
    batches(parts,group);this.scene.add(group);this.groups.set(id,group);
   }
  }
  for(const g of this.groups.values()){
   g.position.z=origin;if(g.userData.water)(g.userData.water.material as THREE.ShaderMaterial).uniforms.time.value=time;
   const apron=g.userData.apronService as {service:THREE.Group;id:number}|undefined;
   if(apron){const a=airportLocation(apron.id),routes=[...travelRoutes(apron.id),...airportGateRoutes(apron.id)].filter(r=>r.kind==='airplane'),flight=routes.find(r=>travelPose(r,time).stop===0);
    const target=flight?.stops[0],u=target?Math.min(1,Math.max(0,(flight!.dwell-travelPose(flight!,time).seconds)/15)):((Math.sin(time*.06)+1)/2);
    const px=a.x-42+(target?target.x-6-(a.x-42):14)*u,pp=a.progress+55+(target?target.progress+9-(a.progress+55):24)*u;
    apron.service.position.set(px,0,-pp);apron.service.rotation.y=target?-.9:.35;
   }
   for(const item of (g.userData.pointwork??[]) as {route:TravelRoute;blade:THREE.Mesh}[]){
    const block=passingBlock(item.route,time,driver);item.blade.rotation.y=(item.route.platform===2?.19:.06)*(block?.switchLocked?1:.8);
   }
   for(const sig of (g.userData.throughSignals??[]) as {route:TravelRoute;lights:THREE.Mesh[]}[]){
    const state=passingBlock(sig.route,time,driver)?.throughSignal;const n=state==='STOP'?0:state==='CAUTION'?1:2;
    sig.lights.forEach((lamp,i)=>lamp.material=i===n?signalMats[i]:signalOff);
   }
   const signals=g.userData.travelSignals as {route:TravelRoute;lights:THREE.Mesh[]}[]|undefined;
   for(const sig of signals??[]){const state=travelSignal(sig.route,time,driver),index=state==='STOP'?0:state==='CAUTION'?1:2;sig.lights.forEach((lamp,i)=>lamp.material=i===index?signalMats[i]:signalOff);}
   const boards=g.userData.travelBoards as {route:TravelRoute;index:number;platform?:1|2;canvas:HTMLCanvasElement;tex:THREE.CanvasTexture;key:string}[]|undefined;
   for(const b of boards??[]){const s=b.route.stops[b.index];if(Math.abs(s.progress-p)>160||Math.abs(s.x-x)>130)continue;
    const v=driver?.route.id===b.route.id?driver.pose:travelPose(b.route,time),status=b.platform!==undefined&&b.platform!==(b.route.platform??1)?'Kein Halt':v.stop===b.index?'Am Gleis':v.next===b.index?`${Math.ceil(v.seconds)} s`:'Planmäßig',target=b.route.stops[v.direction===1?b.route.stops.length-1:0].name,key=b.route.name+'|'+target+'|'+status;
    if(key===b.key)continue;b.key=key;const ctx=b.canvas.getContext('2d')!;ctx.fillStyle='#132838';ctx.fillRect(0,0,512,144);ctx.fillStyle='#e3f0f3';ctx.font='bold 34px sans-serif';ctx.fillText(b.route.name,14,39,480);ctx.font='30px sans-serif';ctx.fillText(target,14,83,480);ctx.fillStyle='#ffce6b';ctx.fillText(status,14,126,480);b.tex.needsUpdate=true;
   }
  }
  const routes=travelRoutesNear(p);for(const r of [...routes]){const e=passingExpress(r);if(e)routes.push(e);}if(active&&!routes.some(r=>r.id===active.id))routes.push(active);if(requested&&!routes.some(r=>r.id===requested.id))routes.push(requested);
  const visible=routes.map(r=>({r,pose:driver?.route.id===r.id?driver.pose:travelPose(r,time)})).filter(({r,pose})=>r.id===active?.id||Math.abs(p-pose.progress)<1000&&Math.abs(x-pose.x)<950);
  this.visibleCabins=visible;
  const ids=new Set(visible.map(v=>v.r.id));
  for(const [id,m] of this.vehicles)if(!ids.has(id)){this.scene.remove(m.body);m.dispose();this.vehicles.delete(id);}
  for(const {r,pose} of visible){let m=this.vehicles.get(r.id);if(!m){m=new TravelVehicle(r);this.vehicles.set(r.id,m);this.scene.add(m.body);}m.update(pose,origin);}
 }
}
