import { city, cityStreets, cityFlyover, cityTerminal } from './city.ts';
import { garageExitPath, garageExitLayout, garageExitRampBand } from './garage-exit.ts';
import { roadOffset } from './driving.ts';
import { interchange, interchanges, westBand, eastEntryBand, EAST_ENTRY_START, bridgeMapOffset, WEST_COUNTRY, EAST_COUNTRY_LENGTH, eastCountryBand, crossroadEnds, eastThroughBand, outerCountryBand, westReturnBand, WEST_RETURN_LENGTH } from './interchange.ts';
import { ruralAt, ruralRoute, ruralRoutes, ruralCenter, scenicCenter, scenicRoute, onScenicRoad, RURAL_FIRST_EXIT, RURAL_INTERVAL, SCENIC_HALF, type RuralRoute } from './rural-road.ts';
import { roadSurface } from './road-network.ts';
import { ROAD_HALF, OPPOSITE_CENTER } from './driving.ts';

const NAMES = [
  ['Waldheim','Birkenhof'], ['Sonnenfeld','Eichenau'], ['Mühlenbach','Lindenhof'],
  ['Falkenried','Tannenbrück'], ['Hohenwiese','Kleinfeld'], ['Bergdorf','Fichtenau'],
] as const;
export type Destination = 'village' | 'hamlet' | 'motorway';
export function destinationNames(r: RuralRoute) { const [village,hamlet]=NAMES[((r.id%NAMES.length)+NAMES.length)%NAMES.length]; return {village,hamlet,motorway:'Autobahn'}; }
export function navigationRoute(progress:number): RuralRoute {
  return ruralAt(progress) ?? ruralRoute(Math.ceil((progress-RURAL_FIRST_EXIT)/RURAL_INTERVAL));
}
export function destinationProgress(r:RuralRoute, target:Destination):number {
  return target==='village'?r.village:target==='hamlet'?scenicRoute(r).village:r.merge;
}
export function destinationRoad(p:number,offset:number,r:RuralRoute,height=.65): 'motorway'|'main'|'scenic'|'interchange'|'garage' {
  if(roadSurface(p,offset,height)==='garage')return 'garage';
  if(roadSurface(p,offset,height)==='interchange')return 'interchange';
  if(onScenicRoad(p,offset,r))return 'scenic';
  if(roadSurface(p,offset)==='rural')return 'main';
  return 'motorway';
}
export interface DestinationSign {progress:number;offset:number;direction:1|-1;lines:readonly [string,string];blue?:boolean;yaw?:number}
/** Bounded name catalog and half-open chunk ownership for textures and signs. */
export function destinationSigns(from:number,to:number):DestinationSign[] {
  const result:DestinationSign[]=[];
  for(const r of ruralRoutes(from-220,to+220)){
    const n=destinationNames(r),b=scenicRoute(r);
    result.push({progress:r.exit-200,offset:ROAD_HALF+7.8,direction:1,lines:[n.village+' / '+n.hamlet,'200 m ↗'],blue:true},
      {progress:r.exit+280,offset:ruralCenter(r.exit+280,r)+9,direction:1,lines:[n.village+' / '+n.hamlet,'Ausfahrt ↗'],blue:true},
      {progress:b.start-70,offset:ruralCenter(b.start-70,r)-8,direction:1,lines:[n.village+' ↑',n.hamlet+' ↗']},
      {progress:b.end+70,offset:ruralCenter(b.end+70,r)-8,direction:-1,lines:[n.village+' ↑',n.hamlet+' ↖']});
    for(const direction of [1,-1] as const){
      const p=r.village-direction*200,q=b.village-direction*110;
      result.push({progress:p,offset:ruralCenter(p,r)+direction*8,direction,lines:[n.village,'50 km/h']},
        {progress:q,offset:scenicCenter(q,r)+direction*(SCENIC_HALF+3),direction,lines:[n.hamlet,'50 km/h']});
      const j=direction===1?b.end-160:b.start+160;
      result.push({progress:j,offset:scenicCenter(j,r)+direction*8,direction,lines:['Landstraße',direction===1?'Autobahn ↑':'Anschluss ↑'],blue:true});
    }
  }
  return result.filter(s=>s.progress>=from&&s.progress<to).sort((a,b)=>a.progress-b.progress);
}

/** Schematic coordinates: distance longitudinally is scaled; lateral distance
 * is exaggerated for readability. The marker uses the very same transform. */
export function mapPoint(r:RuralRoute,p:number,offset:number):readonly [number,number] {
  return [26+Math.max(0,Math.min(1,(p-r.exit+250)/(r.merge-r.exit+500)))*308,52+Math.max(-2350,Math.min(2350,offset))*.04];
}
export function mapPath(r:RuralRoute,road:'motorway'|'opposite'|'main'|'scenic'|'west'|'east-entry'|'bridge'|'west-country'|'east-country'|'crossroad'|'east-through'|'garage-exit'|'outer-west'|'outer-east'|'west-return'|'city'):string {
  const j=interchange(r);
  if(road==='city')return ([-1,1] as const).flatMap(side=>{const c=city(r.id,side),b=cityFlyover(c),t=cityTerminal(c);return [...cityStreets(c),{axis:'x' as const,fixed:b.progress,from:b.left,to:b.right,crossings:[]},{axis:'progress' as const,fixed:t.lane,from:t.from,to:t.to,crossings:[]},... [t.from,t.to].map(fixed=>({axis:'x' as const,fixed,from:c.columns[0],to:t.lane,crossings:[]}))].map(s=>{
    const point=(v:number)=>{const p=s.axis==='x'?s.fixed:v,x=s.axis==='x'?v:s.fixed;return mapPoint(r,p,roadOffset(x,p)).map(n=>n.toFixed(2)).join(' ');};
    return `M${point(s.from)} L${point(s.to)}`;
  });}).join(' ');
  if(road==='garage-exit')return [false,true].map(s=>garageExitPath(r,s).filter((_,i,a)=>i%12===0||i===a.length-1).map((v,i)=>`${i?'L':'M'}${mapPoint(r,v.progress,roadOffset(v.x,v.progress)).map(n=>n.toFixed(2)).join(' ')}`).join(' ')).join(' ');
  if(road==='outer-west'||road==='outer-east'||road==='west-return'){
    const from=road==='west-return'?r.merge-WEST_RETURN_LENGTH:r.exit-250,to=road==='west-return'?r.merge:r.merge+250;
    const points:string[]=[];let active=false;
    for(let p=from;p<=to;p+=5){const b=road==='west-return'?westReturnBand(p,r):outerCountryBand(p,road==='outer-east'?1:-1);if(!b){active=false;continue;}points.push(`${active?'L':'M'}${mapPoint(r,p,(b[0]+b[1])/2).map(n=>n.toFixed(2)).join(' ')}`);active=true;}
    return points.join(' ');
  }
  if(road==='east-through'){
    const from=r.merge-480-150,to=r.merge+250;
    return Array.from({length:81},(_,i)=>{const p=from+(to-from)*i/80,b=eastThroughBand(p)!;return `${i?'L':'M'}${mapPoint(r,p,(b[0]+b[1])/2).map(n=>n.toFixed(2)).join(' ')}`;}).join(' ');
  }
  if(road==='crossroad'){const [l,h]=crossroadEnds(j),a=mapPoint(r,j.progress,bridgeMapOffset(j,l)),b=mapPoint(r,j.progress,bridgeMapOffset(j,h));return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} L${b[0].toFixed(2)} ${b[1].toFixed(2)}`;}
  if(road==='bridge'){const a=mapPoint(r,j.progress,bridgeMapOffset(j,j.west)),b=mapPoint(r,j.progress,bridgeMapOffset(j,j.east));return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} L${b[0].toFixed(2)} ${b[1].toFixed(2)}`;}
  const branch=scenicRoute(r), from=road==='east-country'?j.progress:road==='east-entry'?j.progress+EAST_ENTRY_START:road==='west'?j.entry:road==='scenic'?branch.start:road==='main'?r.exit:r.exit-250;
  const to=road==='east-country'?j.progress+EAST_COUNTRY_LENGTH:road==='west'||road==='east-entry'?j.exit:road==='scenic'?branch.end:road==='main'?r.merge:r.merge+250;
  const points:string[]=[];
  const samples=Array.from({length:81},(_,i)=>from+(to-from)*i/80);
  if(road==='main')samples.push(j.progress-.01,j.progress);
  samples.sort((a,b)=>a-b);
  for(let i=0;i<samples.length;i++){
    const p=samples[i], offset=road==='west-country'?WEST_COUNTRY:road==='east-country'?(eastCountryBand(p,j)![0]+eastCountryBand(p,j)![1])/2:road==='east-entry'?(eastEntryBand(p,j)![0]+eastEntryBand(p,j)![1])/2:road==='motorway'?0:road==='opposite'?OPPOSITE_CENTER:road==='west'?(westBand(p,j)![0]+westBand(p,j)![1])/2:road==='main'?ruralCenter(p,r):scenicCenter(p,r);
    const [x,y]=mapPoint(r,p,offset);points.push(`${i?'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return points.join(' ');
}

/** Signs at the reverse-carriageway exit and both ends of the crossing. */
export function interchangeSigns(from:number,to:number):DestinationSign[]{
  const signs:DestinationSign[]=[];
  for(const j of interchanges(from-250,to+250)){
    const r=ruralRoute(j.id),names=destinationNames(r),p=j.progress;
    signs.push({progress:j.exit+200,offset:OPPOSITE_CENTER-ROAD_HALF-7.5,direction:-1,lines:[names.village+' / '+names.hamlet,'200 m ↗'],blue:true},
      {progress:j.exit-280,offset:westBand(j.exit-280,j)![0]-5,direction:-1,lines:['Ausfahrt','Landstraße ↗'],blue:true},
      {progress:p-28,offset:ruralCenter(p-28,r)+8,direction:1,lines:['Autobahn ←',names.village+' →'],blue:true},
      {progress:p+55,offset:ruralCenter(p+55,r)-8,direction:-1,lines:['Autobahn','Anschluss ↗'],blue:true},
      {progress:p+20,offset:westBand(p+20,j)![0]-5,direction:-1,lines:[names.village+' ←','Landstraße →']},
      {progress:p-10,offset:bridgeMapOffset(j,j.west)+14,direction:1,yaw:Math.PI/2,lines:['Autobahn','Einfahrt ←'],blue:true},
      {progress:p+14,offset:eastEntryBand(p+14,j)![1]+5,direction:1,lines:['Autobahn ↖',names.village+' →'],blue:true},
      {progress:p-10,offset:bridgeMapOffset(j,j.east)-14,direction:1,yaw:-Math.PI/2,lines:['Autobahn','Einfahrt ←'],blue:true},
      {progress:p-55,offset:WEST_COUNTRY+7,direction:1,lines:['Autobahn →',names.village+' →'],blue:true},
      {progress:p+55,offset:WEST_COUNTRY-7,direction:-1,lines:['Autobahn ←',names.village+' ←'],blue:true});
  }
  return signs.filter(s=>s.progress>=from&&s.progress<to).sort((a,b)=>a.progress-b.progress);
}

/** Signs for the new surface continuation and direct underground exit.
 * These are separate from the existing destination sign catalogue. */
export function extensionSigns(from:number,to:number):DestinationSign[]{
  const signs:DestinationSign[]=[];
  for(const r of ruralRoutes(from-300,to+300)){
    const l=garageExitLayout(r),p=l.portal+24,b=garageExitRampBand(p,r)!;
    signs.push({progress:r.merge+200,offset:OPPOSITE_CENTER-ROAD_HALF-7.5,direction:-1,lines:['Landstraße','200 m ↗'],blue:true});
    const reverse=r.merge-340,rb=westReturnBand(reverse,r)!;
    signs.push({progress:reverse,offset:rb[0]-4,direction:-1,lines:['Landstraße','Ausfahrt'],blue:true});
    signs.push({progress:p,offset:b[1]+4,direction:1,lines:['Autobahn ↑','Einfahrt'],blue:true});
    const q=r.merge-480-210;
    signs.push({progress:q,offset:ruralCenter(q,r)+10,direction:1,lines:['Landstraße ↑','Autobahn ↖']});
    const back=r.merge-480+380,band=eastThroughBand(back)!;
    signs.push({progress:back,offset:band[0]-5,direction:-1,lines:[destinationNames(r).village+' ↑','Autobahn ↘']});
  }
  return signs.filter(s=>s.progress>=from&&s.progress<to).sort((a,b)=>a.progress-b.progress);
}
