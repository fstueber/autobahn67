import { ruralAt, ruralCenter, ruralPassingAllowed, type RuralRoute } from '../core/rural-road.ts';
import type { TrafficVehicle } from './traffic.ts';

/** Advisory only: absence of a warning is never clearance to overtake. */
export function ruralTrafficWarning(progress:number,offset:number,direction:1|-1,route:RuralRoute,vehicles:readonly TrafficVehicle[]):string|undefined {
  const side=direction*(offset-ruralCenter(progress,route));
  const ahead=vehicles.filter(v=>ruralAt(v.progress)?.id===route.id&&Math.abs(v.offset-ruralCenter(v.progress,route))<20&&direction*(v.progress-progress)>0)
    .sort((a,b)=>direction*(a.progress-b.progress));
  if(side<.4){
    const oncoming=ahead.find(v=>v.direction!==direction&&direction*(v.progress-progress)<230);
    if(oncoming)return `ONCOMING · ${Math.ceil(direction*(oncoming.progress-progress))} m · Keep right`;
    if(!ruralPassingAllowed(progress,route))return 'NO OVERTAKING · Keep right';
  }
  const tractor=ahead.find(v=>v.kind==='tractor'&&v.direction===direction&&direction*(v.progress-progress)<150);
  if(tractor)return `TRACTOR · ${Math.ceil(direction*(tractor.progress-progress))} m · Slow traffic ahead`;
}
