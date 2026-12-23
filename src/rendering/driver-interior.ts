import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {VehicleProfile} from '../core/vehicle.ts';
/** Camera-local cockpit trim. Layer 1 is visible only in the main driver's view. */
export class DriverInterior {
 private readonly car=new THREE.Group();private readonly bus=new THREE.Group();
 private readonly instrument:HTMLCanvasElement;private readonly instrumentTexture:THREE.CanvasTexture;private lastInstrument='';
 constructor(camera:THREE.PerspectiveCamera){
  const box=new RoundedBoxGeometry(1,1,1,2,.08);
  const dash=new THREE.MeshStandardMaterial({color:0x252b31,roughness:.88});
  const trim=new THREE.MeshStandardMaterial({color:0x526069,roughness:.51,metalness:.2});
  const recess=new THREE.MeshStandardMaterial({color:0x0d1116,roughness:.92});
  this.instrument=document.createElement('canvas');this.instrument.width=384;this.instrument.height=96;
  this.instrumentTexture=new THREE.CanvasTexture(this.instrument);this.instrumentTexture.colorSpace=THREE.SRGBColorSpace;
  const display=new THREE.MeshBasicMaterial({map:this.instrumentTexture});
  const displayGeometry=new THREE.PlaneGeometry(1,1);
  const vent=new THREE.MeshStandardMaterial({color:0x111820,roughness:.75});
  for(const [g,isBus] of [[this.car,false],[this.bus,true]] as const){
   const add=(m:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number,roll=0)=>{const a=new THREE.Mesh(box,m);a.position.set(x,y,z);a.scale.set(w,h,l);a.rotation.z=roll;a.layers.set(1);g.add(a);};
   add(dash,0,-.68,-1.35,2.7,.32,.5);add(trim,0,-.56,-1.37,2.55,.055,.28);
   add(recess,-.10,-.55,-1.12,isBus?.65:.48,.19,.15);
   const screen=new THREE.Mesh(displayGeometry,display);screen.position.set(-.10,-.53,-1.034);screen.scale.set(isBus?.50:.37,.10,1);screen.layers.set(1);g.add(screen);
   add(recess,-.78,-.56,-1.10,.32,.11,.14);for(let n=0;n<4;n++)add(vent,-.78,-.60+n*.024,-1.023,.28,.009,.014);
   add(trim,.88,-.60,-1.14,.42,.028,.20);
   add(recess,.6,-.54,-1.20,.46,.09,.16);
   for(let j=0;j<5;j++)add(trim,.445+j*.075,-.535,-1.109,.035,.06,.018);
   // Pillar and windscreen header are kept at the edge of the wide view.
   for(const side of [-1,1])add(dash,side*1.16,.11,-1.32,.075,1.72,.13,side*.16);
   if(isBus)add(trim,1.18,-.34,-1.31,.09,.48,.15);
   g.layers.set(1);camera.add(g);
  }
  camera.layers.enable(1);
 }
 update(profile:VehicleProfile,walking:boolean,aspect:number,telemetry?:{speed:number;rpm:number;operation:{selector:string;running:boolean};fuel:{litres:number}}){
  if(telemetry){const k=Math.round(telemetry.speed)+'|'+Math.round(telemetry.rpm/150)+'|'+telemetry.operation.selector+'|'+Math.round(telemetry.fuel.litres)+'|'+telemetry.operation.running;
    if(k!==this.lastInstrument){this.lastInstrument=k;const ctx=this.instrument.getContext('2d')!;ctx.fillStyle='#101c25';ctx.fillRect(0,0,384,96);ctx.fillStyle='#cdeaf2';ctx.font='bold 54px sans-serif';ctx.fillText(String(Math.round(telemetry.speed)),18,62);ctx.font='22px sans-serif';ctx.fillText('km/h',145,62);ctx.fillText(telemetry.operation.selector+' · '+Math.round(telemetry.fuel.litres)+' L',230,32);ctx.fillStyle='#69b7c9';ctx.fillRect(231,49,135*Math.min(1,telemetry.rpm/6500),9);this.instrumentTexture.needsUpdate=true;}
  }
  this.car.visible=!walking&&profile.kind==='car';this.bus.visible=!walking&&profile.kind==='bus';
  // Keep the windscreen open in portrait layout.
  const width=Math.max(.78,Math.min(1.5,aspect*.83));this.car.scale.x=this.bus.scale.x=width;
 }
}
