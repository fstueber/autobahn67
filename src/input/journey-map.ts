import {city,cityBounds,cityGridColumns,cityGridRows} from '../core/city.ts';
import {travelRegion,type TravelPoint} from '../core/travel-network.ts';
import {cityJourneyPath,destinations,findDestination,type Destination} from '../core/journey.ts';
import {roadCenter} from '../core/driving.ts';

export interface MapTraffic extends TravelPoint {speed:number}
export class JourneyMap {
 private scale=1;private panX=0;private panY=0;private dragging?:{x:number;y:number};
 private origin:TravelPoint={x:0,progress:0,y:0};
 private region=0;private places:Destination[]=[];private traffic:MapTraffic[]=[];
 private selected?:string;
 private dialog:HTMLDialogElement;private canvas:HTMLCanvasElement;private select:HTMLSelectElement;private summary:HTMLElement;private choose:(id?:string)=>void;
 constructor(dialog:HTMLDialogElement,canvas:HTMLCanvasElement,select:HTMLSelectElement,summary:HTMLElement,choose:(id?:string)=>void){
  this.dialog=dialog;this.canvas=canvas;this.select=select;this.summary=summary;this.choose=choose;
  select.addEventListener('change',()=>{this.selected=select.value||undefined;this.choose(this.selected);this.draw();});
  canvas.addEventListener('pointerdown',e=>{this.dragging={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!this.dragging)return;this.panX+=(e.clientX-this.dragging.x)*canvas.width/canvas.clientWidth;this.panY+=(e.clientY-this.dragging.y)*canvas.height/canvas.clientHeight;this.dragging={x:e.clientX,y:e.clientY};this.draw();});
  const stop=()=>{this.dragging=undefined;};canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
  canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY<0?1.2:1/1.2);},{passive:false});
  dialog.querySelector('[data-zoom-in]')?.addEventListener('click',()=>this.zoom(1.35));
  dialog.querySelector('[data-zoom-out]')?.addEventListener('click',()=>this.zoom(1/1.35));
  dialog.querySelector('[data-recenter]')?.addEventListener('click',()=>{this.scale=1;this.panX=this.panY=0;this.draw();});
 }
 open(p:TravelPoint,traffic:MapTraffic[],selected?:string){
  this.origin=p;this.region=travelRegion(p.progress);this.traffic=traffic;this.selected=selected;
  this.places=[...destinations(this.region),...destinations(this.region+1),...destinations(this.region-1)];
  if(selected&&!this.places.some(v=>v.id===selected)){const d=findDestination(selected);if(d)this.places.push(d);}
  this.select.replaceChildren(new Option('No destination',''),...this.places.map(s=>new Option(s.name+' · '+s.id.split(':')[0],s.id)));
  this.select.value=selected??'';this.scale=1;this.panX=this.panY=0;this.dialog.showModal();this.draw();
 }
 private zoom(f:number){this.scale=Math.min(8,Math.max(.4,this.scale*f));this.draw();}
 private draw(){
  const c=this.canvas,ctx=c.getContext('2d');if(!ctx)return;
  const w=c.width,h=c.height,s=w/5900*this.scale,p0=city(this.region,1).progress;
  const px=(x:number)=>w/2+x*s+this.panX,py=(p:number)=>h/2-(p-p0)*s+this.panY;
  ctx.fillStyle='#182a2e';ctx.fillRect(0,0,w,h);
  const line=(points:TravelPoint[],color:string,width:number)=>{ctx.beginPath();points.forEach((v,i)=>{if(i===0)ctx.moveTo(px(v.x),py(v.progress));else ctx.lineTo(px(v.x),py(v.progress));});ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
  for(let id=this.region-2;id<=this.region+2;id++)for(const side of [-1,1] as const){
   const district=city(id,side),b=cityBounds(district),cols=cityGridColumns(district),rows=cityGridRows(district);
   ctx.fillStyle='#273e3c';ctx.fillRect(px(b.left),py(b.to),(b.right-b.left)*s,(b.to-b.from)*s);
   for(const x of cols)line([{x,progress:b.from,y:0},{x,progress:b.to,y:0}],'#617271',Math.max(1,s*8));
   for(const p of rows)line([{x:b.left,progress:p,y:0},{x:b.right,progress:p,y:0}],p===district.progress?'#afab83':'#617271',Math.max(1,s*8));
   line([{x:b.left,progress:district.progress,y:0},{x:roadCenter(district.progress),progress:district.progress,y:0},{x:b.right,progress:district.progress,y:0}],'#919486',Math.max(2,s*9));
  }
  const motorway:TravelPoint[]=[];for(let p=p0-15000;p<=p0+15000;p+=100)motorway.push({x:roadCenter(p),progress:p,y:0});
  line(motorway,'#d7c071',Math.max(3,14*s));
  for(const t of this.traffic){ctx.fillStyle=t.speed<2?'#fb7968':'#87c9ae';ctx.beginPath();ctx.arc(px(t.x),py(t.progress),2.6,0,Math.PI*2);ctx.fill();}
  const target=this.selected&&findDestination(this.selected);
  if(target)line(cityJourneyPath(this.origin,target),'#69caff',4);
  for(const d of this.places){const x=px(d.x),y=py(d.progress);ctx.fillStyle=d.id===this.selected?'#fbd678':'#d6e5e9';ctx.beginPath();ctx.arc(x,y,d.id===this.selected?6:3.8,0,Math.PI*2);ctx.fill();
   if(this.scale>1.8||d.id===this.selected){ctx.font='14px system-ui';ctx.fillText(d.name,x+7,y-4);}
  }
  ctx.beginPath();ctx.arc(px(this.origin.x),py(this.origin.progress),7,0,Math.PI*2);ctx.fillStyle='#69caff';ctx.fill();ctx.strokeStyle='#e2f5ff';ctx.lineWidth=2;ctx.stroke();
  const length=target?cityJourneyPath(this.origin,target).reduce((sum,v,i,a)=>i?sum+Math.hypot(v.x-a[i-1].x,v.progress-a[i-1].progress):0,0):0;
  this.summary.textContent=target?`${target.name} · ${(length/1000).toFixed(2)} km indicative route`:'Choose a destination. Traffic markers: moving / stopped.';
 }
}
