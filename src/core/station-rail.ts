import { cityStationPair, stationRecovery, CITY_STATION_PLATFORM_HEIGHT, stationTrackProgresses } from './city-station.ts';
import { roadOffset } from './driving.ts';
import { roadSurface } from './road-network.ts';
import type { RuralBox } from './rural-road.ts';

/** Rail deck and supports shared by the renderer and fixed facility colliders.
 * Supports must not occupy existing roads, underground entrances or parking areas. */
export function stationRailBoxes(id:number):RuralBox[] {
  const {west,east}=cityStationPair(id),left=west.trackLeft,right=east.trackRight,h=CITY_STATION_PLATFORM_HEIGHT;
  const boxes:RuralBox[]=[];
  for(const [i,p] of stationTrackProgresses(west).entries()) boxes.push({id:`rail:${id}:deck:${i+1}`,x:(left+right)/2,progress:p,y:h-.3,width:right-left,length:3.6,height:.6,color:0x9ca5a7,solid:true,yaw:0});
  for(let x=left+22;x<right-12;x+=34){
    const clear=[-2,0,2].every(dx=>[-3,0,3].every(dp=>roadSurface(west.trackProgress+dp,roadOffset(x+dx,west.trackProgress+dp))==='grass'&&!stationRecovery(west.trackProgress+dp,x+dx)));
    if(clear){
      boxes.push({id:`rail:${id}:pier:${boxes.length}`,x,progress:west.trackProgress,y:(h-1.1)/2,width:1.8,length:3,height:h-1.1,color:0x9ca5a7,solid:true,yaw:0});
      const tracks=stationTrackProgresses(west);
      boxes.push({id:`rail:${id}:crosshead:${boxes.length}`,x,progress:(tracks[0]+tracks.at(-1)!)/2,y:h-.85,width:2.4,length:tracks.at(-1)!-tracks[0]+3.6,height:.5,color:0x9ca5a7,solid:true,yaw:0});
    }
  }
  return boxes;
}
