import {urbanFloor,urbanRailPose} from '../core/urban-rail.ts';
import type {RailLine,RailPose} from '../core/rail-operator.ts';
import type {Pedestrian} from './pedestrians.ts';

export const MAX_URBAN_PEOPLE=32;
const COLORS=[0x3e6581,0xa46e4a,0x467c68,0x834f6d];
/** Platform crowds follow the same door clock as the visible vehicle. */
export function urbanPassengers(lines:readonly RailLine[],time:number,cameraX:number,manual?:{line:RailLine;pose:RailPose}):Pedestrian[]{
  const people:Pedestrian[]=[];
  for(const line of lines){
    const train=manual?.line.id===line.id?manual.pose:urbanRailPose(line,time);
    for(const [i,stop] of line.stops.entries()){
      if(Math.abs(stop.x-cameraX)>280)continue;
      const dwelling=Math.abs(train.x-stop.x)<.2&&train.doors>.9;
      const phase=((time%7)+7)%7/7;
      for(let j=0;j<4;j++){
        const walking=dwelling&&j<2,d=j===0?1:-1;
        const x=stop.x+(j-1.5)*line.length/5;
        people.push({id:`${line.id}:passenger:${i}:${j}`,x,progress:line.progress+(walking?2.45+(j===0?phase:1-phase)*2.65:4.7),y:urbanFloor(line),yaw:walking?(d===1?0:Math.PI):Math.PI,moving:walking,boarding:walking,stride:time*1.25,color:COLORS[j],luggage:j===3});
      }
    }
  }
  return people.sort((a,b)=>Math.abs(a.x-cameraX)-Math.abs(b.x-cameraX)).slice(0,MAX_URBAN_PEOPLE);
}
