import * as THREE from 'three';
import { stationTransferRamps, stationSurfaceHeight, STATION_ESCALATOR_SPEED, STATION_ESCALATOR_RUN, type CityStation } from '../core/city-station.ts';

const STEP_LENGTH=.4;
const STEPS=Math.ceil(STATION_ESCALATOR_RUN/STEP_LENGTH);
/** Two independently animated escalator belts per platform, on shared sloped
 * walking/collision geometry; the low step risers are visual details. */
export class StationEscalators {
  readonly body=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:0x536879}),2*4*2*STEPS);
  private readonly dummy=new THREE.Object3D();
  constructor(){this.body.frustumCulled=false;this.body.count=0;}
  update(stations:readonly CityStation[],time:number,origin:number){
    let n=0;
    for(const s of stations.slice(0,2))for(const r of stationTransferRamps(s)){
      const center=(r.from+r.to)/2;
      for(const side of [-1,1]){
        const phase=((time*STATION_ESCALATOR_SPEED*side)%STEP_LENGTH+STEP_LENGTH)%STEP_LENGTH;
        for(let i=0;i<STEPS;i++){
          const a=Math.max(r.left,r.left+i*STEP_LENGTH+phase-STEP_LENGTH/2);
          const b=Math.min(r.right,r.left+i*STEP_LENGTH+phase+STEP_LENGTH/2);
          if(b<=a)continue;
          const x=(a+b)/2,y=stationSurfaceHeight(r,x,center);
          this.dummy.position.set(x,y+.015,origin-center-side*.46);
          this.dummy.scale.set(b-a-.012,.16,.87);this.dummy.updateMatrix();
          this.body.setMatrixAt(n++,this.dummy.matrix);
        }
      }
    }
    this.body.count=n;this.body.instanceMatrix.needsUpdate=true;
  }
}
