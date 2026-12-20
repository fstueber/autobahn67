import { cityStationPair } from '../core/city-station.ts';
import { cityBusStopsNear } from '../core/city-transit.ts';
import { cityRoad } from '../core/city.ts';
import { roadCenter, roadSlope } from '../core/driving.ts';
import { busStop } from '../core/transit.ts';
import { garageExitAtOffset } from '../core/garage-exit.ts';
import { tunnelBore, tunnelsNear } from '../core/tunnel.ts';
import { villageGarage } from '../core/garage.ts';
import { OPPOSITE_CENTER, roadOffset } from '../core/driving.ts';
import { destinationNames, destinationProgress, destinationRoad, mapPath, mapPoint, navigationRoute, type Destination } from '../core/navigation.ts';
import { ruralCenter, scenicCenter, scenicRoute } from '../core/rural-road.ts';

/** Optional schematic map; only updates while the More panel and map are open. */
export class NavigationPanel {
  private routeId:number|undefined;
  private readonly svg:SVGSVGElement;
  private readonly target:HTMLSelectElement;
  private readonly status:HTMLElement;
  private readonly panel: HTMLDetailsElement;
  private readonly more: HTMLElement;

  constructor(panel: HTMLDetailsElement, more: HTMLElement) {
    this.panel = panel;
    this.more = more;
    this.svg=panel.querySelector('svg')!;
    this.target=panel.querySelector('select')!;
    this.status=panel.querySelector('[data-navigation-status]')!;
  }
  update(progress:number,offset:number,height=.65):void {
    if(this.more.hidden||!this.panel.open)return;
    const r=navigationRoute(progress),names=destinationNames(r);
    if(this.routeId!==r.id){
      this.routeId=r.id;
      this.target.replaceChildren(new Option('No destination',''),...(['village','hamlet','motorway'] as const).map(k=>new Option(names[k],k)));
      this.target.value='';
      const b=scenicRoute(r);
      const [vx,vy]=mapPoint(r,r.village,ruralCenter(r.village,r)),[hx,hy]=mapPoint(r,b.village,scenicCenter(b.village,r));
      const stops=[busStop(r,1),busStop(r,-1),...cityBusStopsNear(r.exit,r.exit+700)].map(s=>{const [x,y]=mapPoint(r,s.progress,roadOffset(s.x,s.progress));return `<text x="${x}" y="${y+25}" text-anchor="middle" style="font-size:10px;fill:#ffd16b">H</text>`;}).join('');
      const parking=[villageGarage(r),villageGarage(r,true)].map(g=>{
        const [px,py]=mapPoint(r,g.progress,roadOffset(g.x,g.progress));return `<text x="${px}" y="${py+13}" text-anchor="middle" style="font-size:10px;fill:#9ac8ef">P</text>`;
      }).join('');
      const pair=cityStationPair(r.id),stations=[pair.west,pair.east];
      const railPoints=stations.map(s=>mapPoint(r,s.trackProgress,roadOffset((s.left+s.right)/2,s.trackProgress)));
      const railway=`<path d="M${railPoints[0].join(' ')} L${railPoints[1].join(' ')}" stroke="#e6b866" stroke-width="1.5" stroke-dasharray="3 2" fill="none"/>`+stations.map((s,i)=>{const [x,y]=railPoints[i],ax=(s.accessLeft+s.accessRight)/2,a=mapPoint(r,s.accessFrom,roadOffset(ax,s.accessFrom)),b=mapPoint(r,s.accessTo,roadOffset(ax,s.accessTo));return `<path d="M${a.join(' ')} L${b.join(' ')}" class="nav-road"/><circle cx="${x}" cy="${y}" r="3" fill="#e6b866"/><text x="${x+5}" y="${y-4}" style="font-size:9px;fill:#ffd16b">Hbf</text>`;}).join('');
      const tunnels=tunnelsNear(r.exit-250,r.merge+250).map(t=>{
        const [a,y]=mapPoint(r,t.start,0),[b,otherY]=mapPoint(r,t.end,OPPOSITE_CENTER);
        return `<path class="nav-tunnel" d="M${a} ${y}H${b} M${a} ${otherY}H${b}"/><text x="${(a+b)/2}" y="24" text-anchor="middle">Tunnel</text>`;
      }).join('');
      this.svg.innerHTML=`<path class="nav-road nav-motorway" d="${mapPath(r,'motorway')}"/><path class="nav-road nav-motorway" d="${mapPath(r,'opposite')}"/><path class="nav-road" d="${mapPath(r,'west')}"/><path class="nav-road" d="${mapPath(r,'east-entry')}"/><path class="nav-road" d="${mapPath(r,'west-country')} ${mapPath(r,'east-through')} ${mapPath(r,'crossroad')} ${mapPath(r,'outer-west')} ${mapPath(r,'outer-east')} ${mapPath(r,'west-return')}"/><path class="nav-road" d="${mapPath(r,'city')}"/><path class="nav-road nav-bridge" d="${mapPath(r,'bridge')}"/><path class="nav-road nav-main" d="${mapPath(r,'main')}"/><path class="nav-road nav-scenic" d="${mapPath(r,'scenic')}"/><path class="nav-garage-exit" d="${mapPath(r,'garage-exit')}"/>${tunnels}<text x="180" y="38" text-anchor="middle">← Autobahn →</text><circle cx="${vx}" cy="${vy}" r="3.5" class="nav-place"/><text x="${vx}" y="${vy-8}" text-anchor="middle">${names.village}</text><circle cx="${hx}" cy="${hy}" r="3.5" class="nav-place"/><text x="${hx}" y="${hy+14}" text-anchor="middle">${names.hamlet}</text>${parking}${stops}${railway}<circle id="nav-position" r="4.5" class="nav-position"/>`;
    }
    const [x,y]=mapPoint(r,progress,offset),marker=this.svg.querySelector('#nav-position')!;
    marker.setAttribute('cx',String(x));marker.setAttribute('cy',String(y));
    const target=this.target.value as Destination|'';
    this.svg.classList.toggle('nav-target-main',target==='village');
    this.svg.classList.toggle('nav-target-scenic',target==='hamlet');
    this.svg.classList.toggle('nav-target-motorway',target==='motorway');
    const road=destinationRoad(progress,offset,r,height),label=garageExitAtOffset(progress,offset,height)?'B5 Autobahn exit':tunnelBore(progress,offset,height)?'Autobahn tunnel':road==='garage'?'Underground parking':road==='interchange'?(cityRoad(progress,roadCenter(progress)+offset*Math.hypot(1,roadSlope(progress)))?'City':'Interchange'):road==='scenic'?'Scenic road':road==='main'?'Landstraße':'Autobahn / other road';
    const delta=target?destinationProgress(r,target)-progress:0;
    const remaining=target?` · ${names[target]} ${Math.abs(delta/1000).toFixed(1)} km ${delta<0?'back':'forward'} along road axis`:'';
    const status=label+remaining;
    if(this.status.textContent!==status)this.status.textContent=status;
  }
}
