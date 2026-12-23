import type { CityStation } from './city-station.ts';
import type { RuralBox } from './rural-road.ts';
import type { StationWalkPose } from './station-walking.ts';

export interface StationShop {name:string;x:number;progress:number;items:readonly string[]}
export function stationShops(s:CityStation):StationShop[]{
  const m=(s.left+s.right)/2;
  return [
    {name:'Bäckerei',x:m-35,progress:s.hallTo-10,items:['Brötchen · €1.20','Croissant · €2.10']},
    {name:'Café',x:m+35,progress:s.hallTo-10,items:['Kaffee · €2.80','Kuchen · €3.90']},
    {name:'Reisebedarf',x:m-35,progress:s.hallTo-17,items:['Wasser · €1.50','Zeitschrift · €4.00']},
    {name:'Fahrkarten',x:m+35,progress:s.hallTo-17,items:['Weststadt ↔ Oststadt · €3.20','Stadtverkehr · €2.40']},
    {name:'Markthalle',x:m+35,progress:s.hallTo-25,items:['Sandwich · €4.50','Obst · €2.00']},
    {name:'Restaurant',x:m-35,progress:s.hallTo-25,items:['Pasta · €9.50','Suppe · €5.20']},
    {name:'Buchhandlung',x:m+35,progress:s.hallTo-32,items:['Buch · €12.00','Stadtplan · €2.50']},
    {name:'Tourist-Info',x:m-35,progress:s.hallTo-32,items:['Stadtinformation · €0.00','Tageskarte · €7.50']},
    {name:'Ticketautomat',x:m+35,progress:s.hallTo-4,items:['Einzelfahrt · €2.40','Tageskarte · €7.50','Regionalbahn · €3.20']}
  ];
}
export function stationShopNear(s:CityStation,p:StationWalkPose):StationShop|undefined {
  return Math.abs(p.y)<.2?stationShops(s).find(shop=>Math.hypot(shop.x-p.x,shop.progress-p.progress)<4.5):undefined;
}
export function stationHubBoxes(s:CityStation):RuralBox[]{
  const out:RuralBox[]=[];
  const add=(name:string,x:number,progress:number,y:number,width:number,height:number,length:number,color:number,solid=true)=>out.push({id:`hub:${s.cityId}:${s.side}:${name}:${out.length}`,x,progress,y,width,height,length,color,solid,yaw:0});
  for(const [i,shop] of stationShops(s).entries()){
    if(shop.name==='Ticketautomat'){
      add('ticket-machine',shop.x,shop.progress,.95,.8,1.9,.55,0x3a658a);
      add('ticket-display',shop.x,shop.progress+.31,1.36,.62,.48,.07,0xa0d4e7,false);
      add('ticket-output',shop.x,shop.progress+.32,.83,.4,.05,.06,0x283641,false);continue;
    }
    add('shop-counter',shop.x,shop.progress,.58,5.6,1.16,1.3,[0xa87543,0x793f35,0x3d7681,0x325785,0x5e8364,0xa06048,0x6a627f,0x477f94][i%8]);
    add('shop-shelf',shop.x,shop.progress-1.6,1.25,5.6,2.5,.45,0x9ca6aa);
    for(let n=0;n<6;n++)add('goods',shop.x-2.2+n*.85,shop.progress-1.9,1.2,.35,.55,.25,[0xe1b358,0x8abaa5,0xd66d59][n%3],false);
  }
  // Food court seating remains clear of the main hall and ramp axes.
  const m=(s.left+s.right)/2;
  for(const x of [m+13,m+23])for(const p of [s.hallTo-25,s.hallTo-30]){
    add('restaurant-table',x,p,.49,1.8,.12,1.1,0xa58560);
    add('table-leg',x,p,.23,.18,.46,.18,0x657077);
    for(const d of [-1,1])add('restaurant-chair',x+d*1.3,p,.43,.65,.85,.7,0x596c73);
  }
  // Taxi waiting area and bus-link shelter are outside the hall, clear of the car ramp.
  const x=s.right-10,p=s.hallTo+7;
  add('taxi-shelter',x,p,2.7,12,.18,4,0x568b9e,false);
  for(const d of [-1,1])add('taxi-post',x+d*5.6,p,1.35,.2,2.7,.2,0x52636c);
  add('taxi-bench',x,p+.9,.45,5,.9,.65,0x8b9b9e);
  return out;
}
