import * as THREE from 'three';
import { stationTrainArrivals, type CityStation } from '../core/city-station.ts';

/** Reusable double-sided board, refreshed only on a visible timetable change. */
export class StationBoard {
  readonly body=new THREE.Group();
  private readonly canvas=document.createElement('canvas');
  private readonly texture:THREE.CanvasTexture;
  private key='';
  constructor(){
    this.canvas.width=1024;this.canvas.height=512;
    this.texture=new THREE.CanvasTexture(this.canvas);this.texture.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.MeshBasicMaterial({map:this.texture});
    const geometry=new THREE.PlaneGeometry(10.4,5.2);
    for(const direction of [-1,1]){
      const screen=new THREE.Mesh(geometry,material);
      screen.position.z=direction*.09;screen.rotation.y=direction===1?0:Math.PI;this.body.add(screen);
    }
    const backing=new THREE.Mesh(new THREE.BoxGeometry(10.6,5.4,.15),new THREE.MeshLambertMaterial({color:0x263740}));
    this.body.add(backing);this.body.visible=false;
  }
  update(station:CityStation|undefined,time:number,origin:number){
    this.body.visible=!!station;if(!station)return;
    this.body.position.set((station.left+station.right)/2,7.2,origin-(station.hallTo-17));
    const arrivals=stationTrainArrivals(station,time);
    const key=station.name+JSON.stringify(arrivals.map(a=>[a.track,a.departure,a.seconds,a.doors>.95]));
    if(this.key===key)return;this.key=key;
    const ctx=this.canvas.getContext('2d')!;
    ctx.fillStyle='#10283a';ctx.fillRect(0,0,1024,512);
    ctx.font='bold 40px sans-serif';ctx.fillStyle='#f0f7ff';ctx.fillText('ABFAHRT / '+station.name,24,52);
    ctx.font='24px sans-serif';ctx.fillStyle='#a5cee3';ctx.fillText('GLEIS',24,98);ctx.fillText('ZUG',130,98);ctx.fillText('ZIEL',400,98);ctx.fillText('ABFAHRT',770,98);
    arrivals.sort((a,b)=>a.departure-b.departure).forEach((a,i)=>{
      const y=147+i*57;ctx.fillStyle=i%2?'#153247':'#1b3c50';ctx.fillRect(12,y-35,1000,53);
      ctx.font='bold 32px sans-serif';ctx.fillStyle='#e6edee';ctx.fillText(String(a.track),39,y);
      ctx.font='30px sans-serif';ctx.fillText(a.type,130,y);ctx.fillText(a.destination,400,y);
      ctx.fillStyle=a.doors>.95?'#81e3ae':'#ffce79';ctx.fillText(a.doors>.95?`OFFEN · ${a.departure}s`:`${a.departure}s`,770,y);
    });
    this.texture.needsUpdate=true;
  }
}
