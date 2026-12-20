import * as THREE from 'three';
import { busStop, type BusPose, type BusService } from '../core/transit.ts';
import { CityBusService, cityBusStopsNear, type CityBusStop } from '../core/city-transit.ts';
import { ruralRoutes } from '../core/rural-road.ts';
import type { TransitArrival } from '../traffic/transit-traffic.ts';
import { clockText } from '../core/day-night.ts';

/** Reusable procedural bus and a small pool of real-time stop displays. */
export class BusModels {
  readonly body = new THREE.Group();
  private readonly lower=new THREE.Group();
  private readonly upper=new THREE.Group();
  private readonly doors:THREE.Mesh[]=[];
  private readonly seats:THREE.Group[]=[];
  private readonly upperSeats:THREE.Group[]=[];
  private readonly destination:HTMLCanvasElement;
  private readonly destinationTexture:THREE.CanvasTexture;
  private readonly displays:{group:THREE.Group;mark:THREE.Group;canvas:HTMLCanvasElement;texture:THREE.CanvasTexture;key:string}[]=[];
  private target='';
  private readonly accent:THREE.MeshLambertMaterial;
  constructor(scene:THREE.Scene,showDisplays=true){
    const box=new THREE.BoxGeometry(1,1,1);
    const paint=new THREE.MeshLambertMaterial({color:0xe9e5d7}),accent=new THREE.MeshLambertMaterial({color:0x187d91}),dark=new THREE.MeshLambertMaterial({color:0x27343b}),glass=new THREE.MeshBasicMaterial({color:0x8ab2c3,transparent:true,opacity:.18,depthWrite:false}),seat=new THREE.MeshLambertMaterial({color:0x38677e});
    this.accent=accent;
    const part=(material:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number)=>{const m=new THREE.Mesh(box,material);m.position.set(x,y,z);m.scale.set(w,h,l);this.body.add(m);return m;};
    part(paint,0,-1.15,0,2.55,.32,12);for(const z of [-2,1,4])part(accent,-.36,0,z,.045,2.2,.045);part(paint,0,1.26,0,2.55,.18,12);
    part(paint,0,-.8,-5.95,2.55,.6,.1);part(paint,0,1.04,-5.95,2.55,.36,.1);
    part(glass,0,.24,-5.95,2.42,1.15,.04);part(paint,0,-.8,5.95,2.55,.8,.1);part(paint,0,.95,5.95,2.55,.5,.1);part(glass,0,.15,5.95,2.4,1.2,.04);
    for(const side of [-1,1]){
      for(let z=-5.4;z<5.7;z+=1.2){if(side===1&&(Math.abs(z+3.8)<.9||Math.abs(z-.4)<.9))continue;part(accent,side*1.24,-.75,z,.08,.75,1.19);part(glass,side*1.24,.22,z,.035,1.15,1.13);part(paint,side*1.24,.95,z,.08,.3,1.19);part(dark,side*1.24,.18,z-.58,.1,1.65,.08);}
      for(const z of [-3,3]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.28,16),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.08,-1.3,z);this.body.add(wheel);if(z===3){const twin=wheel.clone();twin.position.x=side*.80;this.body.add(twin);}}
      for(let z=-1.9;z<5.3;z+=1.15){part(seat,side*.8,-.72,z,.63,.18,.55);part(seat,side*.8,-.38,z+.25,.63,.68,.12);const passenger=new THREE.Group();passenger.position.set(side*.8,-.1,z);const torso=part(new THREE.MeshLambertMaterial({color:0x456b8a}),0,0,0,.37,.53,.27);const head=part(new THREE.MeshLambertMaterial({color:0xcfa88c}),0,.40,0,.24,.25,.23);passenger.add(torso,head);this.body.add(passenger);this.seats.push(passenger);}
      part(new THREE.MeshBasicMaterial({color:0xfff0cc}),side*.95,-.65,-6,.3,.18,.06);part(new THREE.MeshBasicMaterial({color:0xc52c28}),side*.95,-.65,6,.22,.24,.06);
    }
    for(const z of [-3.8,.4])for(const side of [-1,1]){const m=part(glass,1.26,-.1,z+side*.38,.10,2.1,.75);this.doors.push(m);}
    this.destination=document.createElement('canvas');this.destination.width=512;this.destination.height=96;
    this.destinationTexture=new THREE.CanvasTexture(this.destination);const mat=new THREE.MeshBasicMaterial({map:this.destinationTexture,side:THREE.DoubleSide});
    for(const [x,y,z,rot,w] of [[0,1.04,-6.02,Math.PI,2.3],[0,1.04,6.02,0,2.3],[1.29,.94,-2,Math.PI/2,1.8]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,.28),mat);m.position.set(x,y,z);m.rotation.y=rot;this.body.add(m);}
    for(const child of [...this.body.children])this.lower.add(child);
    this.body.add(this.lower,this.upper);
    const upperPart=(material:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number)=>{const m=new THREE.Mesh(box,material);m.position.set(x,y,z);m.scale.set(w,h,l);this.upper.add(m);};
    if(showDisplays){
    upperPart(paint,0,1.81,0,2.55,.18,12);
    for(const side of [-1,1]){
      upperPart(paint,side*1.24,.48,0,.08,.28,12);
      for(let z=-5.4;z<5.7;z+=1.2){upperPart(glass,side*1.24,1.18,z,.04,1.08,1.12);upperPart(dark,side*1.24,1.18,z-.58,.08,1.12,.08);}
    }
    for(const z of [-5.95,5.95]){upperPart(paint,0,.48,z,2.55,.28,.1);upperPart(glass,0,1.18,z,2.4,1.08,.04);}
    const passengerShirt=new THREE.MeshLambertMaterial({color:0x456b8a}),skin=new THREE.MeshLambertMaterial({color:0xcfa88c});
    for(const side of [-1,1])for(let z=-4.5;z<5.4;z+=1.1){
      upperPart(seat,side*.8,.70,z,.63,.18,.55);upperPart(seat,side*.8,1.04,z+.25,.63,.68,.12);
      const person=new THREE.Group();person.position.set(side*.8,1.04,z);
      const torso=new THREE.Mesh(box,passengerShirt);torso.scale.set(.37,.53,.27);person.add(torso);
      const head=new THREE.Mesh(box,skin);head.position.y=.4;head.scale.set(.24,.25,.23);person.add(head);
      this.upper.add(person);this.upperSeats.push(person);
    }}
    this.upper.visible=false;this.body.visible=false;scene.add(this.body);
    for(let i=0;i<(showDisplays?8:0);i++){
      const group=new THREE.Group(),canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
      const texture=new THREE.CanvasTexture(canvas),board=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.64),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
      board.position.y=2.65;group.add(board);const pole=new THREE.Mesh(box,dark);pole.scale.set(.09,2.5,.09);pole.position.y=1.25;group.add(pole);group.visible=false;scene.add(group);const mark=new THREE.Group(),lineMaterial=new THREE.MeshBasicMaterial({color:0xf5d35f});for(const [x,z,w,l] of [[-1.6,0,.1,15],[1.6,0,.1,15],[0,-7.5,3.2,.1],[0,7.5,3.2,.1]]){const m=new THREE.Mesh(box,lineMaterial);m.position.set(x,.052,z);m.scale.set(w,.012,l);mark.add(m);}mark.visible=false;scene.add(mark);this.displays.push({group,mark,canvas,texture,key:''});
    }
  }
  setDoubleDecker(value:boolean):void {
    this.upper.visible=value;
    this.lower.scale.y=value?.85:1;
    this.lower.position.y=value?-.79:0;
  }
  updateBody(service:BusService|CityBusService|undefined,p:BusPose,origin:number,rotation:THREE.Quaternion,finished=false):void{
    this.body.visible=!!service;
    if(service){this.accent.color.setHex(service.line==='202'||service.line==='302'?0xa85132:0x187d91);this.body.position.set(p.x,p.y,origin-p.progress);this.body.quaternion.copy(rotation);
      this.doors.forEach((m,i)=>{m.position.z=(i<2?-3.8:.4)+(i%2===0?-1:1)*(.38+.72*service.doorPosition);});
      this.seats.forEach((m,i)=>m.visible=i<service.riders.length);
      this.upperSeats.forEach((m,i)=>m.visible=i<Math.max(0,service.riders.length-this.seats.length));
      const target=finished?'Betriebsfahrt':`${service.line} ${service.target}`;
      if(this.target!==target){this.target=target;const c=this.destination.getContext('2d')!;c.fillStyle='#11151b';c.fillRect(0,0,512,96);c.fillStyle='#ffd06a';c.font='bold 54px monospace';c.textBaseline='middle';c.fillText(target,14,48,485);this.destinationTexture.needsUpdate=true;}
    }
  }
  update(service:BusService|CityBusService|undefined,p:BusPose,origin:number,minute:number,rotation:THREE.Quaternion,arrivals:(stop:ReturnType<typeof busStop>)=>TransitArrival[]=()=>[],cityArrivals:(stop:CityBusStop)=>TransitArrival[]=()=>[]):void{
    this.updateBody(service,p,origin,rotation);
    const distance=(s:{x:number;progress:number})=>Math.hypot(s.x-p.x,s.progress-p.progress);
    const stops=[...ruralRoutes(p.progress-700,p.progress+700).flatMap(r=>[busStop(r,1),busStop(r,-1)]),...cityBusStopsNear(p.progress-700,p.progress+700)].filter(s=>distance(s)<700).sort((a,b)=>distance(a)-distance(b));
    this.displays.forEach((d,i)=>{const s=stops[i];d.group.visible=d.mark.visible=!!s;if(!s)return;d.mark.visible=!('cityId' in s);d.mark.position.set(s.x,0,origin-s.progress);d.mark.rotation.y=s.yaw;d.group.position.set(s.curbX,0,origin-s.progress-Math.cos(s.yaw)*6);d.group.rotation.y=s.yaw;
      const pending='cityId' in s?cityArrivals(s):arrivals(s);
      const eta='cityId' in s?(service instanceof CityBusService?service.eta(s,p):undefined):(service instanceof CityBusService?undefined:service?.eta(s,p));
      if(service&&eta!==undefined)pending.push({line:service.line,target:service.target,eta});
      pending.sort((a,b)=>a.eta-b.eta||a.line.localeCompare(b.line));
      const rows=pending.slice(0,2).map(a=>`${a.line} ${a.target}  ${a.eta===0?'Jetzt':`${a.eta} min`}`);
      const key=`${s.name}|${rows.join('|')}|${clockText(minute)}`;
      if(key===d.key)return;d.key=key;const c=d.canvas.getContext('2d')!;c.fillStyle='#10151b';c.fillRect(0,0,512,192);c.fillStyle='#ffd16b';c.font='bold 30px monospace';c.fillText(`${clockText(minute)}  ${s.name}`,12,36,490);c.font='bold 32px monospace';c.fillText(rows[0]??'Kein aktiver Bus',12,101,490);if(rows[1])c.fillText(rows[1],12,157,490);d.texture.needsUpdate=true;
    });
  }
}
