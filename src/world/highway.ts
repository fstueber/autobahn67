import type {AdaptiveCitySignals} from '../core/city-signals.ts';
import { urbanRailLine, urbanRailBoxes, urbanAccess, urbanFloor } from '../core/urban-rail.ts';
import { stationShops } from '../core/station-hub.ts';
import { stationRailBoxes } from '../core/station-rail.ts';
import { stationGroundSurfaces } from '../core/station-walking.ts';
import { stationGarageHoles } from '../core/city-station.ts';
import { cityExtendedLamps, cityTerminal, citiesNear, cityAt, cityBoxes, cityAvenueHalf, cityFlyover, cityFlyoverMesh, cityFlyoverMarks, cityParking, cityParkingSurfaces, cityParkingRails, cityParkingBays, cityCrosswalks, cityWalkGreen, cityCrossingSignalPhase, cityLamps, cityStreets, citySignalPhase, citySignalOffset, cityApproachExists, CITY_STOP_LINE, CITY_HALF, CITY_GROUND_HALF, type CityStreet } from '../core/city.ts';
import { cityStation, cityStationBoxes, cityStationGarageSurfaces, cityStationGarageRails, cityStationPair, stationLift, CITY_STATION_PLATFORM_HEIGHT, stationTrackProgresses, stationPlatformBands } from '../core/city-station.ts';
import { cityBusStopsNear, suburbanBusStopsNear } from '../core/city-transit.ts';
import { addGarageExitModels } from '../rendering/garage-exit-models.ts';
import { garageExitHoles, garageExitOpening, garageExitRampBand } from '../core/garage-exit.ts';
import { groundRectangles } from '../core/terrain-holes.ts';
import { clearSceneryX } from '../core/terrain-clearance.ts';
import { addTunnelModels } from '../rendering/tunnel-models.ts';
import { tunnelAt, tunnelsNear, TUNNEL_LEFT, TUNNEL_RIGHT, TUNNEL_ROOF, TUNNEL_WALL } from '../core/tunnel.ts';
import { garageHole, garagesNear, garageSceneryClear } from '../core/garage.ts';
import { addGarageModels } from '../rendering/garage-models.ts';
import { roadOffset } from '../core/driving.ts';
import { bridgeMesh, bridgeHeight, bridgeSupports, interchange, interchangeAt, interchanges, westBand, westOpening, eastEntryBand, eastOpening, EAST_ENTRY_START, bridgeJunction, interchangeSceneryClear, WEST_COUNTRY, COUNTRY_HALF, crossroadEnds, eastThroughBand, outerCountryBand, westReturnBand, westReturnOpening, westReturnYield, interchangeSignalPhase } from '../core/interchange.ts';
import { destinationSigns, interchangeSigns, extensionSigns } from '../core/navigation.ts';
import { regulationSigns, speedCameras, type Limit } from '../core/regulations.ts';
import { ruralAt, scenicBand, scenicCenter, scenicSeparated, scenicRoute, ruralRoutes, ruralBands, ruralCenter, ruralHalf, ruralOpening, ruralPassingAllowed, ruralBoxes, ruralSignalPhase, villageSideSignalPhase, villageSideStreet, villageParking, villagePavement, VILLAGE_SIDE_REACH, VILLAGE_PAVEMENT_INNER, VILLAGE_PAVEMENT_OUTER, ROUND_OUTER, RURAL_RAMP } from '../core/rural-road.ts';
import { mixColor } from '../core/day-night.ts';
import type { WeatherProfile } from '../core/weather.ts';
import { addServiceModels } from '../rendering/service-models.ts';
import * as THREE from 'three';
import { LANE_WIDTH, OPPOSITE_CENTER, ROAD_HALF, roadCenter, roadSlope } from '../core/driving.ts';

import { CHUNK_LENGTH as LENGTH, DELINEATOR_SPACING, gridPositions, roadsideSign, seededRandom, roadChunkWindow } from '../core/scenery.ts';
import { guardrailSpans, GUARDRAIL_BOTTOM, GUARDRAIL_TOP, ROAD_SAMPLE as SAMPLE, roadX } from '../core/guardrails.ts';
import { networkSigns, outerRailOffset, serviceSection, servicePavedRight, separatedAt, oppositeServiceSection, oppositeServicePavedLeft, oppositeSeparatedAt, oppositeOuterRailOffset, oppositeNetworkSigns } from '../core/road-network.ts';
import type { SignKind } from '../core/scenery.ts';
import { signTexture, surfaceTexture, villageLabel, regulationTexture, destinationTexture } from '../rendering/environment.ts';
import { realisticTexture,roadNormal } from '../rendering/realistic-materials.ts';
import {addDetailedBuildings,addRoadDetails,setFacadeDaylight,type StreetsideDetail} from '../rendering/city-detail.ts';
const grass = new THREE.MeshLambertMaterial({ color: 0xffffff });
const verge = new THREE.MeshLambertMaterial({ color: 0x7c8b68 });
const asphalt = new THREE.MeshStandardMaterial({color:0xb4b4b4,roughness:.96,metalness:.02,envMapIntensity:.20});
const dryAsphalt = new THREE.MeshStandardMaterial({color:0xb4b4b4,roughness:.96,metalness:.02,envMapIntensity:.20});
const dryShoulder = new THREE.MeshStandardMaterial({color:0xd1d1d1,roughness:.96,metalness:.02,envMapIntensity:.20});
const shoulder = new THREE.MeshStandardMaterial({color:0xd1d1d1,roughness:.96,metalness:.02,envMapIntensity:.20});
const white = new THREE.MeshBasicMaterial({ color: 0xe9ece6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
const rail = new THREE.MeshLambertMaterial({ color: 0xb0b9bb, side: THREE.DoubleSide });
const trunk = new THREE.MeshLambertMaterial({ color: 0x79583d });
const leaf = new THREE.MeshLambertMaterial({ color: 0xffffff });
const trunkGeometry = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 5);
const leafGeometry = new THREE.ConeGeometry(1.6, 4.5, 12);
const postGeometry = new THREE.BoxGeometry(0.13, 0.85, 0.13);
const postMaterial = new THREE.MeshLambertMaterial({ color: 0x7e8c90 });
const hillGeometry = new THREE.SphereGeometry(1, 12, 7);
const hillMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff });
const bridgeConcrete = new THREE.MeshLambertMaterial({color:0x9ca5a7});
const bridgeDeckMaterial = new THREE.MeshStandardMaterial({color:0x65696b,roughness:.96,metalness:.02,envMapIntensity:.20});
const fieldMaterial = new THREE.MeshLambertMaterial({color:0xa5a15e});
const pavementMaterial = new THREE.MeshLambertMaterial({color:0xb9b7ad});
const villageBox = new THREE.BoxGeometry(1,1,1);
const villageMaterial = new THREE.MeshLambertMaterial({color:0xffffff});
const lightCase = new THREE.MeshLambertMaterial({color:0x202526});
const signalLampGeometry = new THREE.SphereGeometry(.14, 8, 6);
const signalOn = [0xff3030,0xffc01c,0x42ff69].map(color=>new THREE.MeshBasicMaterial({color}));
const bakerySignGeometry=new THREE.PlaneGeometry(3.95,.63);
const villageSignGeometry=new THREE.PlaneGeometry(.75,.75);
const cityBusSignMaterial=new THREE.MeshBasicMaterial({transparent:true,side:THREE.DoubleSide});
const regulationGeometry = new THREE.PlaneGeometry(1.05,1.05);
const cameraLensGeometry = new THREE.CircleGeometry(.105,12);
const cameraBodyMaterial = new THREE.MeshLambertMaterial({color:0x9ba4a8});
const cameraLensMaterial = new THREE.MeshBasicMaterial({color:0x26333a});
const signalOff = new THREE.MeshLambertMaterial({color:0x252b26});
const dummy = new THREE.Object3D();
const crownGeometry = new THREE.IcosahedronGeometry(1, 2);
const delineatorGeometry = new THREE.BoxGeometry(0.13, 1, 0.18);
const reflectorGeometry = new THREE.BoxGeometry(0.135, 0.24, 0.185);
const delineatorMaterial = new THREE.MeshLambertMaterial({ color: 0xe9e8df });
const reflectorMaterial = new THREE.MeshLambertMaterial({ color: 0x24282a });
const shadowGeometry = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x344b29, transparent: true, opacity: 0.20, depthWrite: false });
const signGeometry = new THREE.PlaneGeometry(4.8, 2.4);
const signBackGeometry = new THREE.BoxGeometry(4.84, 2.44, 0.08);
const signBackMaterial = new THREE.MeshLambertMaterial({ color: 0x7d8d94 });
const signPoleGeometry = new THREE.CylinderGeometry(0.075, 0.075, 3.5, 6);
const cityLimitMaterial=new THREE.MeshBasicMaterial({transparent:true});
const terminalMaterials:THREE.MeshBasicMaterial[]=[];
let parkingMaterial:THREE.MeshBasicMaterial|undefined;
function parkingSignMaterial():THREE.MeshBasicMaterial {if(!parkingMaterial){const canvas=document.createElement('canvas');canvas.width=192;canvas.height=192;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#175c9e';ctx.fillRect(0,0,192,192);ctx.fillStyle='#fff';ctx.font='bold 124px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('P',96,97);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;parkingMaterial=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});}return parkingMaterial;}
function terminalMaterial(index:number):THREE.MeshBasicMaterial {
  if(!terminalMaterials[index]){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#174f78';ctx.fillRect(0,0,256,96);ctx.fillStyle='#fff';ctx.font='bold 40px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(`ZOB ${index?'B':'A'}`,128,48);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;terminalMaterials[index]=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});}
  return terminalMaterials[index];
}
const cityTowerMaterial = new THREE.MeshLambertMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:0});
const cityLampMaterial=new THREE.MeshBasicMaterial({color:0xffe6ad});
const cityWalkRed=new THREE.MeshBasicMaterial({color:0xf64343});
const cityWalkGreenMat=new THREE.MeshBasicMaterial({color:0x42ff69});
function cityWindowLights():THREE.CanvasTexture {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#000';ctx.fillRect(0,0,128,256);
  for(let y=5;y<256;y+=16)for(let x=5;x<128;x+=16)if((x*3+y*7)%80<32){ctx.fillStyle='#ffdca0';ctx.fillRect(x,y,10,10);}
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function cityFacadeTexture():THREE.CanvasTexture {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#dedfe2';ctx.fillRect(0,0,128,256);
  for(let y=5;y<256;y+=16)for(let x=5;x<128;x+=16){
    ctx.fillStyle=(x+y)%48===0?'#b8d3dd':'#526c83';ctx.fillRect(x,y,10,10);
    ctx.fillStyle='#9ab3c4';ctx.fillRect(x,y,2,10);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

/** A strip builder merges all road markings and continuous surfaces into a handful of meshes. */
class Strip {
  private positions: number[] = [];
  private indices: number[] = [];
  private uvs: number[] = [];
  private readonly start: number;
  constructor(start: number) { this.start = start; }
  add(from: number, to: number, left: number, right: number, y: number, yRight = y, endLeft = left, endRight = right): void {
    const steps = Math.max(1, Math.ceil((to - from) / SAMPLE));
    const base = this.positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const s = from + (to - from) * i / steps;
      const xLeft = roadX(s, left + (endLeft - left) * i / steps), xRight = roadX(s, right + (endRight - right) * i / steps);
      this.positions.push(xLeft, y, this.start - s, xRight, yRight, this.start - s);
      // Global UVs remain aligned across chunk boundaries and origin shifts.
      this.uvs.push(xLeft / 4, s / 4, xRight / 4, s / 4);
      if (i > 0) { const a = base + 2 * (i - 1); this.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  mesh(material: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices); geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.ownsGeometry = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
function instance(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rotation = 0): void {
  dummy.position.set(x, y, z); dummy.rotation.set(0, rotation, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

/** City rectangles are clipped to the same streamed longitudinal chunks as
 * all other pavement. World-space X is converted only at the strip boundary. */
function addCityDistricts(group:THREE.Group,start:number,end:number):void {
  const roads=new Strip(start),marks=new Strip(start),walks=new Strip(start);
  const add=(strip:Strip,left:number,right:number,from:number,to:number,y:number)=>{
    const a=Math.max(start,from),b=Math.min(end,to);if(a>=b||left>=right)return;
    strip.add(a,b,roadOffset(left,a),roadOffset(right,a),y,y,roadOffset(left,b),roadOffset(right,b));
  };
  const cities=citiesNear(start,end);
  if(!cities.length)return;
  for(const c of cities){
    const terminal=cityTerminal(c);
    add(roads,terminal.left,terminal.right,terminal.from,terminal.to,.034);
    add(walks,terminal.right,terminal.platform+4,terminal.from,terminal.to,.009);
    const signals:{x:number;p:number;yaw:number;axis:CityStreet['axis'];offset:number}[]=[];
    const roadside:StreetsideDetail[]=[];
    for(const street of cityStreets(c)){
      const xAxis=street.axis==='x',f=street.fixed,H=CITY_HALF;
      if(xAxis&&(f+24<start||f-24>=end))continue;
      if(xAxis){
        add(roads,street.from,street.to,f-H,f+H,.033);
        if(f===c.progress){
          for(let x=street.from;x<street.to;x+=1){const q=Math.min(x+1,street.to),w=Math.min(cityAvenueHalf(c,x),cityAvenueHalf(c,q));
            for(const d of [-1,1]){
              if(w>H+.001)add(roads,x,q,Math.min(f+d*H,f+d*w),Math.max(f+d*H,f+d*w),.033);
              add(walks,x,q,f+d*(w+1.5)-1.4,f+d*(w+1.5)+1.4,.029);
              if(w>H+.15)add(marks,x,q,f+d*(w-.2)-.06,f+d*(w-.2)+.06,.046);
            }
          }
        }else for(const d of [-1,1])add(walks,street.from,street.to,f+d*6.5-1.4,f+d*6.5+1.4,.029);
      }else{
        add(roads,f-H,f+H,street.from,street.to,.034);
        for(const d of [-1,1])add(walks,f+d*6.5-1.4,f+d*6.5+1.4,street.from,street.to,.029);
      }
      // Kerbs and drainage grates remain outside junctions and pedestrian crossings.
      for(let t=street.from+18;t<street.to-12;t+=35){
        if(street.crossings.some(k=>Math.abs(k-t)<15))continue;
        const x=xAxis?t:f,p=xAxis?f:t;if(p<start||p>=end)continue;
        const edge=xAxis&&f===c.progress?cityAvenueHalf(c,t):H;
        for(const side of [-1,1])roadside.push({x,progress:p,axis:street.axis,side,edge});
      }
      // Do not paint lane lines through the intersections.
      for(let t=xAxis?street.from:street.from+Math.max(0,Math.floor((start-street.from-2)/2))*2;t<Math.min(street.to,xAxis?street.to:end+2);t+=2){
        const q=Math.min(t+2,street.to);if(street.crossings.some(k=>Math.abs(k-(t+q)/2)<H+3))continue;
        for(const e of [-H+.3,H-.3,0]){
          const central=xAxis&&f===c.progress;
          const near=street.crossings.some(k=>Math.abs(k-(t+q)/2)<24);
          if((e===0||central&&!near)&&Math.floor(t/2)%4!==0)continue;
          if(xAxis)add(marks,t,q,f+e-.07,f+e+.07,.046);
          else add(marks,f+e-.07,f+e+.07,t,q,.046);
        }
      }
      // Four approach signals at each interior crossing, and stop lines on
      // the same right-hand lanes used by the city driver simulation.
      for(const cross of street.crossings)for(const d of [-1,1] as const){
        const t=cross-d*CITY_STOP_LINE;
        if(!cityApproachExists(c,street,cross,d))continue;
        const side=xAxis?-d:d;
        const wide=xAxis&&f===c.progress?cityAvenueHalf(c,t):H;
        const x=xAxis?t:f+side*6.4,p=xAxis?f+side*(wide+1.4):t;
        if(xAxis)add(marks,t-.16,t+.16,Math.min(f,f+side*(wide-.3)),Math.max(f,f+side*(wide-.3)),.048);
        else add(marks,Math.min(f,f+side*4.7),Math.max(f,f+side*4.7),t-.16,t+.16,.048);
        // Right-turn arrow in the outer approach lane, mirrored by direction.
        if(xAxis&&f===c.progress&&t>=street.from&&t<=street.to){
          for(const distance of [21,38]){
            const a=cross-d*distance,b=a-d*3.0;
            if(Math.min(a,b)<street.from||Math.max(a,b)>street.to)continue;
            const z=f+side*6.1,tip=f+side*7.9;
            add(marks,Math.min(a,b),Math.max(a,b),z-.13,z+.13,.049);
            add(marks,a-.15,a+.15,Math.min(z,tip),Math.max(z,tip),.049);
            for(let k=0;k<8;k++){const v=tip-side*k*.1,q=v-side*.1,w=(k+1)*.075;
              add(marks,a-w,a+w,Math.min(v,q),Math.max(v,q),.049);}
          }
        }
        if(p<start||p>=end)continue;
        signals.push({x,p,yaw:xAxis?-d*Math.PI/2:d===1?0:Math.PI,axis:street.axis,offset:citySignalOffset(c.id,xAxis?cross:f,xAxis?f:cross)});
      }
    }
    addRoadDetails(group,roadside,start);
    // Batch the signal housings and lights by phase rather than one draw call
    // per lamp. The same signal materials are switched by the simulation clock.
    if(signals.length){
      const poles=new THREE.InstancedMesh(signPoleGeometry,postMaterial,signals.length),housings=new THREE.InstancedMesh(villageBox,lightCase,signals.length);
      signals.forEach((s,i)=>{instance(poles,i,s.x,1.75,start-s.p,1,1,1);instance(housings,i,s.x,3.05,start-s.p,.48,1.12,.28,s.yaw);});group.add(poles,housings);
      for(const axis of ['x','progress'] as const)for(const offset of [0,4,8,12,16]){
        const positions=signals.filter(s=>s.axis===axis&&s.offset===offset);if(!positions.length)continue;
        const lamps=signalOn.map((mat,i)=>{
          const batch=new THREE.InstancedMesh(signalLampGeometry,mat,positions.length);
          positions.forEach((s,j)=>instance(batch,j,s.x+Math.sin(s.yaw)*.17,3.4-i*.35,start-s.p+Math.cos(s.yaw)*.17,1,1,1));
          group.add(batch);return batch;
        });
        (group.userData.citySignals??=[]).push({id:c.id,axis,offset,lamps});
      }
    }
    const parking=cityParking(c);add(roads,parking.left,parking.right,parking.from,parking.to,.032);
    for(const [x,p,d] of [[parking.left+3,parking.westRamp+6,1],[parking.right-3,parking.eastRamp-6,-1]])if(p>=start&&p<end){const g=new THREE.Group();g.position.set(x,0,start-p);g.rotation.y=d*Math.PI/2;const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.position.y=1.75;g.add(pole);const sign=new THREE.Mesh(regulationGeometry,parkingSignMaterial());sign.position.set(0,2.7,.1);g.add(sign);group.add(g);}

    if(c.progress-60>=start&&c.progress-60<end){
      for(const [material,meshes] of [[bridgeDeckMaterial,cityParkingSurfaces(c,start)],[bridgeConcrete,cityParkingRails(c,start)]] as const)for(const data of meshes){
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(data.vertices,3));geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();
        const mesh=new THREE.Mesh(geometry,material);mesh.userData.ownsGeometry=true;group.add(mesh);
      }
      const bays=cityParkingBays(c),lines=new THREE.InstancedMesh(villageBox,white,bays.length*3);
      bays.forEach((b,i)=>{for(const [j,d] of [-1,1].entries())instance(lines,i*3+j,b.x,b.y+.045,start-b.progress+d*1.5,6,.02,.08);instance(lines,i*3+2,b.x+(b.x<(parking.deckLeft+parking.deckRight)/2?-3:3),b.y+.045,start-b.progress,.08,.02,3);});group.add(lines);
    }
    const flyover=cityFlyover(c);
    if(flyover.progress>=start&&flyover.progress<end)for(const part of ['deck','north','south','marks'] as const){
      const data=part==='marks'?cityFlyoverMarks(c,start):cityFlyoverMesh(c,start,part),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(data.vertices,3));geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,part==='deck'?bridgeDeckMaterial:part==='marks'?white:bridgeConcrete);mesh.userData.ownsGeometry=true;group.add(mesh);
    }
    const station=cityStation(c);
    for(const f of stationGroundSurfaces(station))add(walks,f.left,f.right,f.from,f.to,.014);
    if(station.trackProgress>=start&&station.trackProgress<end){
      for(const [material,meshes] of [[bridgeDeckMaterial,cityStationGarageSurfaces(c,start)],[bridgeConcrete,cityStationGarageRails(c,start)]] as const)for(const data of meshes){
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(data.vertices,3));geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();
        const mesh=new THREE.Mesh(geometry,material);mesh.userData.ownsGeometry=true;group.add(mesh);
      }
      const stationBoxes=cityStationBoxes(c);
      for(const color of new Set(stationBoxes.map(b=>b.color))){const parts=stationBoxes.filter(b=>b.color===color);
        const material=color===0x88bbd1?new THREE.MeshBasicMaterial({color,transparent:true,opacity:.32,depthWrite:false}):color===0xe7f9ff?new THREE.MeshBasicMaterial({color}):new THREE.MeshLambertMaterial({color});
        const models=new THREE.InstancedMesh(villageBox,material,parts.length);
        parts.forEach((b,i)=>instance(models,i,b.x,b.y,start-b.progress,b.width,b.height,b.length));models.userData.ownsMaterial=true;group.add(models);
      }
      const sign=(label:string,x:number,p:number,y:number,width:number,height:number,yaw=0)=>{
        const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;const ctx=canvas.getContext('2d')!;
        ctx.fillStyle='#15364b';ctx.fillRect(0,0,768,128);ctx.font='bold 54px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f0f7ff';ctx.fillText(label,384,64,730);
        const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
        const material=new THREE.MeshBasicMaterial({map:texture}),geometry=new THREE.PlaneGeometry(width,height),mesh=new THREE.Mesh(geometry,material),back=new THREE.Mesh(geometry,material);
        mesh.position.set(x,y,start-p);mesh.rotation.y=yaw;mesh.userData.ownsGeometry=true;mesh.userData.ownsMaterial=true;
        back.position.copy(mesh.position);back.rotation.y=yaw+Math.PI;group.add(mesh,back);
      };
      const m=(station.left+station.right)/2,lift=stationLift(station);
      sign(station.name,m,station.hallTo+.15,5,20,2,Math.PI);
      for(const x of [m-18,m+18])sign('TICKETS  ·  INFORMATION',x,station.hallTo-9,3.8,10,1,Math.PI);
      sign('GLEISE 1 – 6  ·  BAHNSTEIGE →',m,station.hallFrom+11,3.1,21,1.4,Math.PI);
      for(const band of stationPlatformBands(station))for(const x of [m-22,m+22])sign(`GLEIS ${band.tracks.join(' / ')}`,x,(band.from+band.to)/2,11.1,4.6,.7,Math.PI/2);
      for(const band of stationPlatformBands(station)){
        sign('ROLLTREPPEN / ESCALATORS',station.left+23,(band.from+band.to)/2,10.6,3.8,.6,Math.PI/2);
        sign('GLEIS '+band.tracks.join(' / '),station.left+6,(band.from+band.to)/2,14.55,3.2,.6,Math.PI/2);
      }
      sign('Weststadt ↔ Oststadt',m,station.trackProgress+10.5,11,22,1.2);
      for(let l=0;l<=5;l++)sign(l?`B${l}  ·  LIFT ↑ HBF`:'LIFT  ·  B1 – B5',lift.x,lift.progress+.98,-3.8*l+2.55,5,.9);
      for(const shop of stationShops(station))sign(shop.name,shop.x,shop.progress,2.8,5.4,.65,Math.PI);
      sign('TAXI / BUS / ZOB',station.right-10,station.hallTo+7,2.9,10,.75);
      sign('BUS 301 / 302',station.right+.9,station.trackProgress,2.6,4,.65,Math.PI/2);
      sign('P  ·  HBF TIEFGARAGE', (station.accessLeft+station.accessRight)/2,station.accessFrom+.5,3.1,9,1.1);
      sign('HBF  P  ↗',station.accessLeft-9,station.accessFrom+2,2.4,3.5,.75,-Math.PI/2);
      sign('HBF  P  ↖',station.accessRight+9,station.accessFrom+2,2.4,3.5,.75,Math.PI/2);

    }
    if(c.side===-1){
      const pair=cityStationPair(c.id),p=pair.west.trackProgress;
      if(p>=start&&p<end){
        const x0=pair.west.trackLeft,x1=pair.east.trackRight;
        const structure=stationRailBoxes(c.id),support=new THREE.InstancedMesh(villageBox,bridgeConcrete,structure.length);
        structure.forEach((b,i)=>instance(support,i,b.x,b.y,start-b.progress,b.width,b.height,b.length));group.add(support);
        const tracks=stationTrackProgresses(pair.west);
        for(const center of tracks)for(const d of [-.72,.72]){const railLine=new THREE.Mesh(villageBox,postMaterial);railLine.position.set((x0+x1)/2,CITY_STATION_PLATFORM_HEIGHT+.055,start-(center+d));railLine.scale.set(x1-x0,.11,.08);group.add(railLine);}
        const count=Math.floor((x1-x0)/1.5),sleepers=new THREE.InstancedMesh(villageBox,lightCase,count*tracks.length);
        for(let i=0;i<count;i++)tracks.forEach((center,j)=>instance(sleepers,i*tracks.length+j,x0+i*1.5+.75,CITY_STATION_PLATFORM_HEIGHT+.022,start-center,.22,.04,2.5));group.add(sleepers);        
                
      }
    }
    for(const kind of ['tram','metro'] as const){
      const line=urbanRailLine(c,kind);if(line.progress<start||line.progress>=end)continue;
      const boxes=urbanRailBoxes(c,kind);
      for(const color of new Set(boxes.map(b=>b.color))){
        const parts=boxes.filter(b=>b.color===color),mat=color===0xe7f9ff?new THREE.MeshBasicMaterial({color}):new THREE.MeshLambertMaterial({color});
        const mesh=new THREE.InstancedMesh(villageBox,mat,parts.length);parts.forEach((b,i)=>instance(mesh,i,b.x,b.y,start-b.progress,b.width,b.height,b.length));mesh.userData.ownsMaterial=true;group.add(mesh);
      }
      for(const [i,stop] of line.stops.entries()){
        const a=urbanAccess(line,i),canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;
        const ctx=canvas.getContext('2d')!;ctx.fillStyle=kind==='tram'?'#9a641d':'#164e83';ctx.fillRect(0,0,768,128);ctx.font='bold 45px sans-serif';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(`${kind==='tram'?'T':'U'}${c.side===1?1:2} · ${stop.name}`,384,80,738);
        const texture=new THREE.CanvasTexture(canvas),mat=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}),geom=new THREE.PlaneGeometry(7,.85);
        for(const y of [2.4,urbanFloor(line)+2.5]){const mesh=new THREE.Mesh(geom,mat);mesh.position.set(a.x,y,start-(line.progress+5.25));mesh.rotation.y=Math.PI;group.add(mesh);if(y===2.4){mesh.userData.ownsGeometry=true;mesh.userData.ownsMaterial=true;}}
      }
    }
    for(const crossing of cityCrosswalks(c)){
      for(let x=crossing.x-4.8;x<crossing.x+4.8;x+=.95)add(marks,x,x+.46,crossing.progress-1.65,crossing.progress+1.65,.048);
      for(const d of [-1,1]){
        const p=crossing.progress+d*6.5;add(marks,crossing.x+(d===1?-4.8:0),crossing.x+(d===1?0:4.8),p-.12,p+.12,.048);
        if(p<start||p>=end)continue;
        const x=crossing.x-d*6.3,model=new THREE.Group();model.position.set(x,0,start-p);model.rotation.y=d===1?Math.PI:0;
        const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.position.y=1.75;model.add(pole);
        const housing=new THREE.Mesh(villageBox,lightCase);housing.position.y=3;housing.scale.set(.48,1.12,.28);model.add(housing);
        const lamps=signalOn.map((m,i)=>{const lamp=new THREE.Mesh(signalLampGeometry,m);lamp.position.set(0,3.35-i*.35,.17);model.add(lamp);return lamp;});
        (group.userData.cityCrossingSignals??=[]).push({id:c.id,lamps});group.add(model);
      }
      if(crossing.progress>=start&&crossing.progress<end)for(const d of [-1,1]){
        const model=new THREE.Group();model.position.set(crossing.x+d*6.3,0,start-crossing.progress);
        model.rotation.y=d*Math.PI/2;const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.scale.y=.7;pole.position.y=1.225;model.add(pole);
        const housing=new THREE.Mesh(villageBox,lightCase);housing.position.y=2.3;housing.scale.set(.34,.62,.18);model.add(housing);
        const lamp=new THREE.Mesh(signalLampGeometry,cityWalkRed);lamp.position.set(0,2.3,.12);model.add(lamp);group.add(model);
        (group.userData.cityWalkSignals??=[]).push({id:c.id,lamp});
      }
    }
    const lamps=cityExtendedLamps(c).filter(l=>l.progress>=start&&l.progress<end);
    if(lamps.length){const poles=new THREE.InstancedMesh(villageBox,postMaterial,lamps.length),heads=new THREE.InstancedMesh(villageBox,cityLampMaterial,lamps.length);
      lamps.forEach((l,i)=>{instance(poles,i,l.x,3.8,start-l.progress,.17,7.6,.17);instance(heads,i,l.x,7.65,start-l.progress,.55,.18,.75);});group.add(poles,heads);}
    const signP=c.progress-c.side*7.7,signX=(c.side===1?c.columns[0]:c.columns.at(-1)!)-c.side*16;
    if(signP>=start&&signP<end){
      const model=new THREE.Group();model.position.set(signX,0,start-signP);model.rotation.y=-c.side*Math.PI/2;
      const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.scale.y=.72;pole.position.y=1.26;model.add(pole);
      const board=new THREE.Mesh(regulationGeometry,cityLimitMaterial);board.position.set(0,2.55,.1);model.add(board);group.add(model);
    }
    for(const stop of [...cityBusStopsNear(start-24,end+24),...suburbanBusStopsNear(start-24,end+24)].filter(s=>s.cityId===c.id&&s.side===c.side)){
      for(const x of [stop.x-1.55,stop.x+1.55])add(marks,x-.06,x+.06,stop.progress-7.5,stop.progress+7.5,.048);
      for(const p of [stop.progress-7.5,stop.progress+7.5])add(marks,stop.x-1.55,stop.x+1.55,p-.06,p+.06,.048);
      const platform=stop.id.startsWith('city-bus:')&&(stop.id.endsWith(':0')||stop.id.endsWith(':1'));
      if(platform){const a=stop.curbX+stop.direction*.4,b=stop.curbX+stop.direction*4.4;add(walks,Math.min(a,b),Math.max(a,b),stop.progress-24,stop.progress+24,.012);}
      if(stop.progress<start||stop.progress>=end)continue;
      const model=new THREE.Group();model.position.set(stop.curbX,0,start-stop.progress);model.rotation.y=stop.yaw;
      const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.scale.y=.55;pole.position.y=.96;model.add(pole);
      const board=new THREE.Mesh(villageSignGeometry,cityBusSignMaterial);board.position.set(0,2.02,.08);model.add(board);
      for(const z of [-2,2]){const post=new THREE.Mesh(villageBox,postMaterial);post.position.set(1.4,1.15,z);post.scale.set(.12,2.3,.12);model.add(post);}
      const roof=new THREE.Mesh(villageBox,bridgeConcrete);roof.position.set(1.0,2.35,0);roof.scale.set(1.8,.14,4.4);model.add(roof);
      const bench=new THREE.Mesh(villageBox,pavementMaterial);bench.position.set(1.35,.48,0);bench.scale.set(.55,.14,2.5);model.add(bench);
      if(platform){const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.6),terminalMaterial(Number(stop.id.endsWith(':1'))));panel.position.set(1,2.85,0);panel.rotation.y=-Math.PI/2;panel.userData.ownsGeometry=true;model.add(panel);}
      group.add(model);
    }
    const boxes=cityBoxes(c).filter(b=>b.progress>=start&&b.progress<end);
    for(const b of boxes.filter(b=>/:(mall|hotel):extended:.*:canopy$/.test(b.id))){
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#15364b';ctx.fillRect(0,0,512,96);ctx.font='bold 54px sans-serif';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(b.id.includes(':mall:')?'CITY MALL · CAFÉ':'GRAND CITY HOTEL',256,65,485);
      const material=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),side:THREE.DoubleSide}),geometry=new THREE.PlaneGeometry(12,1),mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(b.x,3.6,start-b.progress+2.01);mesh.userData.ownsGeometry=true;mesh.userData.ownsMaterial=true;group.add(mesh);
    }
    const architectural=boxes.filter(b=>b.id.includes(':tower:')||/:(hotel|mall):.*:upper$/.test(b.id));
    addDetailedBuildings(group,architectural,start);
    const parts=boxes.filter(b=>!architectural.includes(b));if(parts.length){
      const models=new THREE.InstancedMesh(villageBox,villageMaterial,parts.length);
      parts.forEach((b,i)=>{instance(models,i,b.x,b.y,start-b.progress,b.width,b.height,b.length);models.setColorAt(i,new THREE.Color(b.color));});models.castShadow=true;models.receiveShadow=true;group.add(models);
    }
  }
  group.add(walks.mesh(pavementMaterial),roads.mesh(asphalt),marks.mesh(white));
}

/** Streams a bounded set of road chunks; neighbouring chunks share identical boundary samples. */
export class Highway {
  private readonly chunks = new Map<number, THREE.Group>();
  private readonly destinationMaterials = new Map<string,THREE.MeshBasicMaterial>();
  private readonly regulationMaterials = new Map<Limit|null,THREE.MeshBasicMaterial>();
  private readonly signs: Record<SignKind, THREE.MeshBasicMaterial>;
  private readonly scene: THREE.Scene;
  private readonly villageLabels: Record<'bakery'|'bus'|'yield'|'no-entry',THREE.MeshBasicMaterial>;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.villageLabels={bakery:new THREE.MeshBasicMaterial({map:villageLabel('bakery')}),bus:new THREE.MeshBasicMaterial({map:villageLabel('bus'),transparent:true}),yield:new THREE.MeshBasicMaterial({map:villageLabel('yield'),transparent:true}),'no-entry':new THREE.MeshBasicMaterial({map:villageLabel('no-entry'),transparent:true})};
    grass.map = realisticTexture('grass');
    pavementMaterial.map = realisticTexture('pavers');
    for(const material of [asphalt,shoulder,dryAsphalt,dryShoulder,bridgeDeckMaterial]){material.map=realisticTexture('asphalt');material.normalMap=roadNormal();material.normalScale.set(.38,.38);material.needsUpdate=true;}
    cityTowerMaterial.map ??= cityFacadeTexture();
    cityTowerMaterial.emissiveMap ??= cityWindowLights();
    cityLimitMaterial.map ??= regulationTexture(50);
    cityBusSignMaterial.map ??= villageLabel('bus');
    this.signs = {
      direction: new THREE.MeshBasicMaterial({ map: signTexture('direction') }),
      motorway: new THREE.MeshBasicMaterial({ map: signTexture('motorway') }),
      exit: new THREE.MeshBasicMaterial({ map: signTexture('exit') }),
      'exit-now': new THREE.MeshBasicMaterial({ map: signTexture('exit-now') }),
      service: new THREE.MeshBasicMaterial({ map: signTexture('service') }),
      merge: new THREE.MeshBasicMaterial({ map: signTexture('merge') }),
      'rural-exit': new THREE.MeshBasicMaterial({ map: signTexture('rural-exit') }),
      'rural-now': new THREE.MeshBasicMaterial({ map: signTexture('rural-now') }),
      'rural-return': new THREE.MeshBasicMaterial({ map: signTexture('rural-return') }),
      'village': new THREE.MeshBasicMaterial({ map: signTexture('village') }),
      'village-end': new THREE.MeshBasicMaterial({ map: signTexture('village-end') }),
      'roundabout': new THREE.MeshBasicMaterial({ map: signTexture('roundabout') }),
      'signal-ahead': new THREE.MeshBasicMaterial({ map: signTexture('signal-ahead') })
    };
  }
  setWeather(profile: WeatherProfile, light = Number(!profile.night)): void {
    cityTowerMaterial.emissiveIntensity=(1-light)*.85;setFacadeDaylight(light);
    cityLampMaterial.color.setHex(mixColor(0xffdf9a,0x8e8d86,light));
    asphalt.color.setHex(profile.roadColor); bridgeDeckMaterial.color.setHex(profile.roadColor); shoulder.color.setHex(profile.shoulderColor);
    for(const material of [asphalt,shoulder,bridgeDeckMaterial]){material.roughness=.96-.71*profile.wetness;material.envMapIntensity=.2+.48*profile.wetness;material.normalScale.setScalar(.38-.22*profile.wetness);}
    white.color.setHex(profile.markingColor);
    const winter=profile.season==='winter';grass.map=realisticTexture(winter?'snow':'grass');grass.color.setHex(profile.season==='autumn'?0xd8bc80:0xffffff);
    leaf.color.setHex(winter?0x9ca99e:profile.season==='autumn'?0xeac078:0xffffff);hillMaterial.color.setHex(winter?0xe1e7e9:0xffffff);
    for (const sign of [...Object.values(this.signs), ...this.regulationMaterials.values(), ...this.destinationMaterials.values()]) sign.color.setHex(mixColor(0xa4a9b4, 0xffffff, light));
  }
  update(progress: number, origin: number, time = 0,direction:1|-1=1,adaptive?:AdaptiveCitySignals): void {
    const {first,last}=roadChunkWindow(progress,direction);
    for (const [index, group] of this.chunks) {
      if (index < first || index > last) {
        this.scene.remove(group);
        // Strip geometries are owned by this chunk. Instanced meshes share geometry and materials.
        group.traverse(obj => { if (obj instanceof THREE.InstancedMesh) obj.dispose(); else if (obj instanceof THREE.Mesh && obj.userData.ownsGeometry) obj.geometry.dispose(); if(obj instanceof THREE.Mesh && obj.userData.ownsMaterial){const mat=obj.material as THREE.MeshBasicMaterial;mat.map?.dispose();mat.dispose();} });
        this.chunks.delete(index);
      }
    }
    for (let index = first; index <= last; index++) {
      let group = this.chunks.get(index);
      if (!group) { group = this.create(index); this.chunks.set(index, group); this.scene.add(group); }
      group.position.z = origin - index * LENGTH;
      const signals = group.userData.ruralSignals as {id:number;lamps:THREE.Mesh[];side?:boolean; interchange?:boolean}[] | undefined;
      for (const signal of signals ?? []) {
        const phase=signal.interchange?interchangeSignalPhase(time,signal.id,!!signal.side):signal.side?villageSideSignalPhase(time,signal.id):ruralSignalPhase(time,signal.id);
        signal.lamps.forEach((lamp,i)=>{lamp.material=(i===0&&(phase==='red'||phase==='red-amber')||i===1&&(phase==='amber'||phase==='red-amber')||i===2&&phase==='green')?signalOn[i]:signalOff;});
      }
      const crossings=group.userData.cityCrossingSignals as {id:number;lamps:THREE.Mesh[]}[]|undefined;
      for(const signal of crossings??[]){const phase=cityCrossingSignalPhase(time,signal.id);signal.lamps.forEach((lamp,i)=>lamp.material=(i===0&&(phase==='red'||phase==='red-amber')||i===1&&(phase==='amber'||phase==='red-amber')||i===2&&phase==='green')?signalOn[i]:signalOff);}
      const walkers=group.userData.cityWalkSignals as {id:number;lamp:THREE.Mesh}[]|undefined;
      for(const signal of walkers??[])signal.lamp.material=cityWalkGreen(time,signal.id)?cityWalkGreenMat:cityWalkRed;
      const citySignals=group.userData.citySignals as {id:number;axis:CityStreet['axis'];offset:number;lamps:THREE.Mesh[]}[]|undefined;
      for(const signal of citySignals??[]){
        const phase=adaptive?.phase(time,signal.id,signal.axis,signal.offset)??citySignalPhase(time,signal.id,signal.axis,signal.offset);
        signal.lamps.forEach((lamp,i)=>{lamp.material=(i===0&&(phase==='red'||phase==='red-amber')||i===1&&(phase==='amber'||phase==='red-amber')||i===2&&phase==='green')?signalOn[i]:signalOff;});
      }
    }
  }
  private create(index: number): THREE.Group {
    const group = new THREE.Group();
    const start = index * LENGTH, end = start + LENGTH;
    const otherCenter = OPPOSITE_CENTER;
    const strip = (mat: THREE.Material, l: number, r: number, y: number) => {
      const s = new Strip(start); s.add(start, end, l, r, y); group.add(s.mesh(mat));
    };
    // Cut the visible terrain at each real excavation, matching the ground collider.
    const garages=garagesNear(start,end),holes=[...garages.map(garageHole),...garageExitHoles(start,end),...stationGarageHoles(start,end)];
    const terrain=new Strip(start);
    // Use road-relative outer boundaries, but exact global coordinates for
    // both excavation edges. Split at every overlapping opening.
    const cuts=[start,end,...holes.flatMap(h=>[Math.max(start,h.from),Math.min(end,h.to)]).filter(p=>p>=start&&p<=end)].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];if(b<=a)continue;
      if(!holes.some(h=>h.from<b&&h.to>a)){terrain.add(a,b,roadOffset(-CITY_GROUND_HALF,a),roadOffset(CITY_GROUND_HALF,a),-.025,-.025,roadOffset(-CITY_GROUND_HALF,b),roadOffset(CITY_GROUND_HALF,b));continue;}
      for(const rect of groundRectangles(a,b,-CITY_GROUND_HALF,CITY_GROUND_HALF,holes)){
        const l=roadOffset(rect.left,a),r=roadOffset(rect.right,a);
        const el=roadOffset(rect.left,b),er=roadOffset(rect.right,b);
        if(l<r&&el<er)terrain.add(a,b,l,r,-.025,-.025,el,er);
      }
    }
    group.add(terrain.mesh(grass));
    addGarageExitModels(group,start,end);
    for(const g of garages)if(g.progress>=start&&g.progress<end)addGarageModels(group,g,start);
    strip(verge, -44, 15, 0.001);
    const tunnel=tunnelAt(start);
    addTunnelModels(group,start,end);
    if(tunnel){
      // A low landscaped embankment covers the cut-and-cover shell. The
      // motorway runs continuously at ground level through both open portals.
      strip(grass,TUNNEL_LEFT-TUNNEL_WALL,TUNNEL_RIGHT+TUNNEL_WALL,TUNNEL_ROOF+.02);
      const banks=new Strip(start);
      banks.add(start,end,TUNNEL_LEFT-12,TUNNEL_LEFT-TUNNEL_WALL,-.02,TUNNEL_ROOF+.02);
      banks.add(start,end,TUNNEL_RIGHT+TUNNEL_WALL,TUNNEL_RIGHT+12,TUNNEL_ROOF+.02,-.02);
      group.add(banks.mesh(grass));
    }
    for (const center of [0, otherCenter]) {
      strip(tunnel?dryShoulder:shoulder, center - ROAD_HALF - (center===otherCenter?3:1), center + ROAD_HALF + (center===otherCenter?1:3), 0.015);
      strip(tunnel?dryAsphalt:asphalt, center - ROAD_HALF, center + ROAD_HALF, 0.025);
    }
    const branch = new Strip(start);
    const markings = new Strip(start);
    // Shared 4 m geometry grid for the ramps, markings and physical barriers.
    // The shoulder already exists; the branch extends its outer edge smoothly.
    let hasBranch = false;
    for (let s = start; s < end; s += SAMPLE) {
      const a = serviceSection(s), b = serviceSection(s + SAMPLE);
      if (!a || !b) continue;
      hasBranch = true;
      const rightA = servicePavedRight(s)!, rightB = servicePavedRight(s + SAMPLE)!;
      branch.add(s, s + SAMPLE, a.left, rightA, .027, .027, b.left, rightB);
      markings.add(s, s + SAMPLE, rightA - .15, rightA, .035, .035, rightB - .15, rightB);
      // Do not draw a solid line through the merge or exit opening.
      if (separatedAt(s) && separatedAt(s + SAMPLE)) {
        markings.add(s, s + SAMPLE, a.left, a.left + .15, .035, .035, b.left, b.left + .15);
      }
    }
    for(let s=start;s<end;s+=SAMPLE){
      const a=oppositeServiceSection(s),b=oppositeServiceSection(s+SAMPLE);if(!a||!b)continue;
      const l=oppositeServicePavedLeft(s)!,r=oppositeServicePavedLeft(s+SAMPLE)!;
      hasBranch=true;branch.add(s,s+SAMPLE,l,a.right,.027,.027,r,b.right);
      markings.add(s,s+SAMPLE,l,l+.15,.035,.035,r,r+.15);
      if(oppositeSeparatedAt(s)&&oppositeSeparatedAt(s+SAMPLE))markings.add(s,s+SAMPLE,a.right-.15,a.right,.035,.035,b.right-.15,b.right);
    }
    if (hasBranch) group.add(branch.mesh(asphalt));
    // Four single-lane ramps and the through Landstraße use shared bands.
    const westRoad=new Strip(start),westMarks=new Strip(start);
    strip(asphalt,WEST_COUNTRY-COUNTRY_HALF,WEST_COUNTRY+COUNTRY_HALF,.029);
    for(let p=start;p<end;p+=SAMPLE){
      const j=interchangeAt(p+SAMPLE/2),junction=!!j&&Math.abs(p+SAMPLE/2-j.progress)<8;
      const r=ruralAt(p+SAMPLE/2),remote=r&&westReturnBand(p+SAMPLE/2,r);
      for(const edge of [-COUNTRY_HALF,COUNTRY_HALF])if(!junction&&!(remote&&edge>0&&remote[0]<WEST_COUNTRY+COUNTRY_HALF&&remote[1]>WEST_COUNTRY+COUNTRY_HALF))westMarks.add(p,p+SAMPLE,WEST_COUNTRY+edge-.065,WEST_COUNTRY+edge+.065,.039);
      if(!junction&&Math.floor(p/SAMPLE)%3===0)westMarks.add(p,p+SAMPLE,WEST_COUNTRY-.065,WEST_COUNTRY+.065,.039);
    }
    // Two-way eastern continuation joins the next transverse junction.
    for(let p=start;p<end;p++){
      const a=eastThroughBand(p),b=eastThroughBand(p+1);if(!a||!b)continue;
      westRoad.add(p,p+1,a[0],a[1],.031,.031,b[0],b[1]);
      const rural=ruralAt(p),overlap=rural&&ruralBands(p,rural).some(v=>a[0]<=v[1]&&a[1]>=v[0]);
      if(overlap||interchanges(p,p+1).some(j=>Math.abs(p+.5-j.progress)<7))continue;
      for(const edge of [0,1] as const){const d=edge===0?.12:-.12;westMarks.add(p,p+1,a[edge]+d-.06,a[edge]+d+.06,.041,.041,b[edge]+d-.06,b[edge]+d+.06);}
      if(((p%10)+10)%10<4)westMarks.add(p,p+1,(a[0]+a[1])/2-.06,(a[0]+a[1])/2+.06,.041,.041,(b[0]+b[1])/2-.06,(b[0]+b[1])/2+.06);
    }
    for(let p=start;p<end;p++){
      for(const side of [-1,1] as const){
        const a=outerCountryBand(p,side),b=outerCountryBand(p+1,side);if(!a||!b)continue;
        westRoad.add(p,p+1,a[0],a[1],.031,.031,b[0],b[1]);
        // The circular approach overlaps the transverse road at its tangent.
        if(a[1]-a[0]<8||b[1]-b[0]<8||interchanges(p,p+1).some(j=>Math.abs(p+.5-j.progress)<7))continue;
        for(const e of [0,1] as const){const d=e===0?.12:-.12;westMarks.add(p,p+1,a[e]+d-.06,a[e]+d+.06,.041,.041,b[e]+d-.06,b[e]+d+.06);}
        if(Math.floor(p/5)%2===0){const c=(a[0]+a[1])/2,d=(b[0]+b[1])/2;westMarks.add(p,p+1,c-.065,c+.065,.041,.041,d-.065,d+.065);}
      }
      const r=ruralAt(p),a=r&&westReturnBand(p,r),b=r&&westReturnBand(p+1,r);
      if(!a||!b)continue;
      const outer=otherCenter-ROAD_HALF;
      const join=WEST_COUNTRY+COUNTRY_HALF;
      const clip=(v:readonly [number,number])=>Math.max(join,Math.min(v[0],outer));
      const right=(v:readonly [number,number])=>Math.max(join,Math.min(v[1],outer));
      if(right(a)>clip(a)||right(b)>clip(b))westRoad.add(p,p+1,clip(a),right(a),.029,.029,clip(b),right(b));
      for(const e of [0,1] as const){if(e===1&&westReturnOpening(p)||a[e]>=WEST_COUNTRY-COUNTRY_HALF&&a[e]<=WEST_COUNTRY+COUNTRY_HALF)continue;const d=e===0?.12:-.12;westMarks.add(p,p+1,a[e]+d-.06,a[e]+d+.06,.039,.039,b[e]+d-.06,b[e]+d+.06);}
    }
    const arrow=(p:number,o:number,d:1|-1)=>{
      const a=p-d*2.8,b=p+d*.6,c=p+d*2.8;
      if(Math.min(a,c)<start||Math.max(a,c)>end)return;
      westMarks.add(Math.min(a,b),Math.max(a,b),o-.12,o+.12,.041);
      if(d===1)westMarks.add(b,c,o-.75,o+.75,.041,.041,o-.035,o+.035);
      else westMarks.add(c,b,o-.035,o+.035,.041,.041,o-.75,o+.75);
    };
    for(const j of interchanges(start,end)) {
      const r=ruralAt(j.progress)!;
      for(const d of [100,220]){
        arrow(r.exit+d,ruralCenter(r.exit+d,r),1);
        arrow(j.exit-d,(eastEntryBand(j.exit-d,j)![0]+eastEntryBand(j.exit-d,j)![1])/2,1);
        arrow(j.exit-d,(westBand(j.exit-d,j)![0]+westBand(j.exit-d,j)![1])/2,-1);
        arrow(j.entry+d,(westBand(j.entry+d,j)![0]+westBand(j.entry+d,j)![1])/2,-1);
      }
      for(const [from,to,band,side] of [[j.entry,j.progress,westBand,-1],[j.progress,j.exit,westBand,-1],[j.progress,j.exit,eastEntryBand,1]] as const){
        for(let p=Math.max(start,from);p<Math.min(end,to);p+=1){
          const q=Math.min(p+1,end,to),a=band(p,j)!,b=band(q,j)!;
          const outer=side===1?ROAD_HALF:otherCenter-ROAD_HALF;
          const clip=(v:readonly [number,number])=>side===1?[Math.max(v[0],outer),Math.max(v[1],outer)]:[Math.min(v[0],outer),Math.min(v[1],outer)];
          const [al,ar]=clip(a),[bl,br]=clip(b);
          westRoad.add(p,q,al,ar,.029,.029,bl,br);
          // Edge lines only: these are one-way ramps, not two-way roads.
          if(!bridgeJunction((p+q)/2,j)){
            const opening=side===1?eastOpening(p):westOpening(p);
            for(const edge of [0,1] as const){
              if(opening&&edge===(side===1?0:1))continue;
              const o=edge===0?.12:-.12;
              westMarks.add(p,q,a[edge]+o-.055,a[edge]+o+.055,.039,.039,b[edge]+o-.055,b[edge]+o+.055);
            }
          }

        }
      }
      const yieldLine=j.progress+8;
      if(yieldLine>=start&&yieldLine+.35<=end){const a=westBand(yieldLine,j)!,b=westBand(yieldLine+.35,j)!;westMarks.add(yieldLine,yieldLine+.35,a[0],a[1],.040,.040,b[0],b[1]);}
      // Western and eastern surface continuations beyond the actual deck.
      const [left,right]=crossroadEnds(j);
      const mouths=[j.west,j.east,roadX(j.progress,WEST_COUNTRY),roadX(j.progress,192),left,right];
      for(const [l,h] of [[left,j.west],[j.east,right]] as const){
        const a=Math.max(start,j.progress-5),b=Math.min(end,j.progress+5);
        if(a<b)westRoad.add(a,b,roadOffset(l,a),roadOffset(h,a),.030,.030,roadOffset(l,b),roadOffset(h,b));
        for(const z of [-4.7,4.7]){
          const p=j.progress+z;if(p>=start&&p+.12<=end)for(let x=l;x<h;x+=2){const q=Math.min(h,x+2);if(cityAt(p,(x+q)/2)||mouths.some(m=>Math.abs((x+q)/2-m)<10))continue;westMarks.add(p,p+.12,roadOffset(x,p),roadOffset(q,p),.040,.040,roadOffset(x,p+.12),roadOffset(q,p+.12));}
        }
        // Leave the ramp junctions unmarked, so no solid lines cross turning paths.
        for(let x=l+10;x<h-10;x+=12){const p=j.progress-.065;if(cityAt(p,x+2.5)||mouths.some(m=>Math.abs(x+2.5-m)<11))continue;if(p>=start&&p+.13<=end)westMarks.add(p,p+.13,roadOffset(x,p),roadOffset(Math.min(x+5,h-10),p),.041,.041,roadOffset(x,p+.13),roadOffset(Math.min(x+5,h-10),p+.13));}
      }
      // Stop lines for the two transverse directions at each ramp crossing.
      // Bridge-side lines must follow the actual deck height.
      for(const x of [j.west,j.east])for(const dir of [-1,1] as const){
        const stopX=x-dir*10,from=j.progress+(dir===1?-4.7:0),to=j.progress+(dir===1?0:4.7);
        if(from<start||to>end)continue;
        const h=bridgeHeight(j,stopX)+.05;
        westMarks.add(from,to,roadOffset(stopX-.16,from),roadOffset(stopX+.16,from),h,h,roadOffset(stopX-.16,to),roadOffset(stopX+.16,to));
      }
      // Entire transverse bridge belongs to exactly one streamed visual chunk.
      if(j.progress>=start&&j.progress<end)for(const b of bridgeSupports(j)){
        const model=new THREE.Mesh(villageBox,bridgeConcrete);model.scale.set(b.width,b.height,b.length);
        model.position.set(b.x,b.y,start-j.progress);group.add(model);
      }
      if(j.progress>=start&&j.progress<end)for(const part of ['deck','north','south','mark'] as const){
        const data=bridgeMesh(j,start,part),geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.BufferAttribute(data.vertices,3));
        geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();
        // Asphalt is slightly above the ground at the approach joints, like other roads.
        const model=new THREE.Mesh(geometry,part==='deck'?bridgeDeckMaterial:part==='mark'?white:bridgeConcrete);
        model.position.y=.03;model.userData.ownsGeometry=true;group.add(model);
      }

    }
    for(const r of ruralRoutes(start,end)){
      for(const d of [100,220]){arrow(r.merge-d,ruralCenter(r.merge-d,r),1);const b=westReturnBand(r.merge-d,r)!;arrow(r.merge-d,(b[0]+b[1])/2,-1);}
      const p=westReturnYield(r);if(p>=start&&p+.35<=end){const a=westReturnBand(p,r)!,b=westReturnBand(p+.35,r)!;westMarks.add(p,p+.35,a[0],a[1],.040,.040,b[0],b[1]);}
    }
    group.add(westRoad.mesh(asphalt),westMarks.mesh(white));
    addCityDistricts(group,start,end);
    // Rural strips use a finer grid at the circular island and meet at the
    // centre line elsewhere. Geometry and surface classification share bands.
    const ruralStrip = new Strip(start), ruralMarks = new Strip(start), fields = new Strip(start), pavements = new Strip(start);
    let hasRural=false,hasFields=false,hasPavement=false;
    for(let s=start;s<end;s+=1){
      const r=ruralAt(s), next=ruralAt(s+1);if(!r||!next||r.id!==next.id)continue;
      hasRural=true;const a=ruralBands(s,r), b=ruralBands(s+1,r);
      // The crossing is a separate transverse strip, not a diagonal seam.
      if(s+1!==r.exit+RURAL_RAMP)for(let i=0;i<2;i++)ruralStrip.add(s,s+1,a[i][0],a[i][1],.028,.028,b[i][0],b[i][1]);
      const sa=scenicBand(s,r), sb=scenicBand(s+1,r);
      if(sa&&sb){
        const al=Math.max(sa[0],a[1][1]),bl=Math.max(sb[0],b[1][1]);
        if(sa[1]>al||sb[1]>bl)ruralStrip.add(s,s+1,Math.min(al,sa[1]),sa[1],.028,.028,Math.min(bl,sb[1]),sb[1]);
        if(scenicSeparated(s,r)&&scenicSeparated(s+1,r)){
          ruralMarks.add(s,s+1,sa[0]+.08,sa[0]+.20,.036,.036,sb[0]+.08,sb[0]+.20);
          ruralMarks.add(s,s+1,sa[1]-.20,sa[1]-.08,.036,.036,sb[1]-.20,sb[1]-.08);
          const sc=scenicCenter(s,r),sd=scenicCenter(s+1,r);
          // Solid centre line along the narrow, winding alternate route.
          ruralMarks.add(s,s+1,sc-.065,sc+.065,.037,.037,sd-.065,sd+.065);
        }
      }
      const j=interchange(r),bridgeMouth=bridgeJunction(s+.5,j);
      if(!villageSideStreet(s+.5,r)&&!bridgeMouth)for(const edge of [0,1]){if(edge===0&&ruralOpening(s))continue;if(edge===1&&sa&&sb&&sa[0]<=a[1][1]&&sa[1]>=a[1][1])continue;const x=a[edge][edge], y=b[edge][edge];ruralMarks.add(s,s+1,x+(edge===0?.08:-.20),x+(edge===0?.20:-.08),.036,.036,y+(edge===0?.08:-.20),y+(edge===0?.20:-.08));}
      if(s===j.progress-8)ruralMarks.add(s,s+.35,a[0][0],a[1][1],.04);
      const c=ruralCenter(s,r),d=ruralCenter(s+1,r), ring=r.roundabout!==undefined&&Math.abs(s-r.roundabout)<ROUND_OUTER+4;
      if(Math.min(s-r.exit,r.merge-s)>RURAL_RAMP+12&&!ring&&!bridgeMouth&&!ruralOpening(s)&&!villageSideStreet(s+.5,r)&&(!ruralPassingAllowed(s,r)||((s%10+10)%10<4)))ruralMarks.add(s,s+1,c-.07,c+.07,.037,.037,d-.07,d+.07);
      if(villageSideStreet(s+.5,r)) {
        ruralStrip.add(s,s+1,c-VILLAGE_SIDE_REACH,c-4,.028,.028,d-VILLAGE_SIDE_REACH,d-4);
        ruralStrip.add(s,s+1,c+4,c+VILLAGE_SIDE_REACH,.028,.028,d+4,d+VILLAGE_SIDE_REACH);
        // Centre marking along both transverse approaches, not across junction.
        if(s===r.village)for(const side of [-1,1])ruralMarks.add(s,s+.12,c+Math.min(side*6,side*VILLAGE_SIDE_REACH),c+Math.max(side*6,side*VILLAGE_SIDE_REACH),.037);
        // Transverse stop/yield line, on each incoming lane.
        if(r.signal!==undefined){const side=s<r.village?-1:1;
          ruralMarks.add(s,s+1,c+side*8.2-.18,c+side*8.2+.18,.038,.038,d+side*8.2-.18,d+side*8.2+.18);
        }
      }
      if(villagePavement(s+.5,r)) {
        hasPavement=true;
        for(const side of [-1,1]){
          const l=Math.min(side*VILLAGE_PAVEMENT_INNER,side*VILLAGE_PAVEMENT_OUTER),h=Math.max(side*VILLAGE_PAVEMENT_INNER,side*VILLAGE_PAVEMENT_OUTER);
          pavements.add(s,s+1,c+l,c+h,.041,.041,d+l,d+h);
          if(villageParking(s+.5,r,side)){
            const a=Math.min(side*VILLAGE_PAVEMENT_OUTER,side*9),b=Math.max(side*VILLAGE_PAVEMENT_OUTER,side*9);
            ruralStrip.add(s,s+1,c+a,c+b,.028,.028,d+a,d+b);
            const outer=side*9;
            ruralMarks.add(s,s+1,c+outer-.07,c+outer+.07,.036,.036,d+outer-.07,d+outer+.07);
          }
        }
      }
      if(r.signal!==undefined){
        // Stop lines on both approaches and zebra stripes at the crossing.
        if(s===r.signal-8||s===r.signal+7)ruralMarks.add(s,s+1,s<r.signal?c:c-ruralHalf(s,r),s<r.signal?c+ruralHalf(s,r):c,.038);
        if(s>=r.signal+4&&s<r.signal+7&&s%2===0)for(let o=-3.4;o<3.4;o+=1.1)ruralMarks.add(s,s+1,c+o,c+o+.55,.038);
      }
      if(Math.min(s-r.exit,r.merge-s)>RURAL_RAMP+30&&Math.abs(s-r.village)>240&&(!r.roundabout||Math.abs(s-r.roundabout)>55)&&Math.floor((s-r.exit)/320)%2===0){fields.add(s,s+1,c+12,c+55,.002,.002,d+12,d+55);hasFields=true;}
    }
    if(hasRural)group.add(ruralStrip.mesh(asphalt),ruralMarks.mesh(white));
    if(hasFields)group.add(fields.mesh(fieldMaterial));
    if(hasPavement)group.add(pavements.mesh(pavementMaterial));
    for (const center of [0, otherCenter]) {
      for (const edge of [-ROAD_HALF, ROAD_HALF]) {
        if (center === 0 && edge > 0 || center === otherCenter && edge < 0) {
          for (let s = start; s < end; s += SAMPLE) {
            const opening = center===otherCenter ? (westOpening(s+SAMPLE/2) || (!!oppositeServiceSection(s+SAMPLE/2)&&!oppositeSeparatedAt(s+SAMPLE/2))) : (!!serviceSection(s + SAMPLE / 2) && !separatedAt(s + SAMPLE / 2)) || ruralOpening(s+SAMPLE/2) || eastOpening(s+SAMPLE/2) || garageExitOpening(s+SAMPLE/2);
            if (!opening || Math.floor(s / SAMPLE) % 2 === 0) { const width=opening?.15:.075; markings.add(s, s + SAMPLE, center + edge - width, center + edge + width, .036); }
          }
        } else markings.add(start, end, center + edge - .075, center + edge + .075, .032);
      }
      for (let s = Math.floor(start / 18) * 18; s < end; s += 18) for (const lane of [-LANE_WIDTH / 2, LANE_WIDTH / 2]) {
        if (s + 6 > start) markings.add(Math.max(s, start), Math.min(s + 6, end), center + lane - 0.075, center + lane + 0.075, 0.033);
      }
    }
    group.add(markings.mesh(white));
    const rails = new Strip(start);
    const railPosts: { progress: number; offset: number }[] = [];
    for (let s = start; s < end; s += SAMPLE) {
      for (const span of guardrailSpans(Math.round(s / SAMPLE))) {
        const l = span.left, r = span.right;
        rails.add(s, s + SAMPLE, l, l + .015, GUARDRAIL_BOTTOM, GUARDRAIL_TOP, r, r + .015);
        rails.add(s, s + SAMPLE, l - .04, l + .04, GUARDRAIL_TOP, GUARDRAIL_TOP, r - .04, r + .04);
        railPosts.push({ progress: s, offset: l });
      }
    }
    group.add(rails.mesh(rail));
    const posts = new THREE.InstancedMesh(postGeometry, postMaterial, railPosts.length);
    railPosts.forEach(({ progress: s, offset }, i) => instance(posts, i, roadX(s, offset), .4, start - s, 1, 1, 1));
    group.add(posts);
    // Delineator posts follow a global 50 m grid, not the chunk boundaries.
    const positions = gridPositions(start, end, DELINEATOR_SPACING);
    const delineators = new THREE.InstancedMesh(delineatorGeometry, delineatorMaterial, positions.length * 2);
    const reflectors = new THREE.InstancedMesh(reflectorGeometry, reflectorMaterial, positions.length * 2);
    positions.forEach((s, i) => {
      const j=interchangeAt(s),r=ruralAt(s),east=j&&eastEntryBand(s,j),west=j&&westBand(s,j);
      const exit=r&&garageExitRampBand(s,r);
      const right=garageExitOpening(s)&&exit?exit[1]:ruralOpening(s)&&r?ruralBands(s,r)[1][1]:eastOpening(s)&&east?east[1]:outerRailOffset(s);
      const remote=r&&westReturnBand(s,r);
      const left=westOpening(s)&&(west||remote)?(west??remote)![0]:oppositeOuterRailOffset(s);
      const offsets = [Math.max(outerRailOffset(s),right)+.8,Math.min(oppositeOuterRailOffset(s),left)-.8];
      offsets.forEach((offset, j) => {
        const x = roadCenter(s) + offset * Math.hypot(1, roadSlope(s));
        instance(delineators, i * 2 + j, x, 0.5, start - s, 1, 1, 1);
        instance(reflectors, i * 2 + j, x, 0.79, start - s, 1, 1, 1);
      });
    });
    group.add(delineators, reflectors);
    const kind = roadsideSign(index);
    const signs: { progress: number; offset: number; kind: SignKind; direction?: 1 | -1 }[] = [...networkSigns(start, end),...oppositeNetworkSigns(start,end)];
    for(const r of ruralRoutes(start-220,end+220)){
      const entries: {progress:number;offset:number;kind:SignKind}[]=[
        {progress:r.merge-RURAL_RAMP-90,offset:ruralCenter(r.merge-RURAL_RAMP-90,r)-9,kind:'rural-return'},
        {progress:r.village+200,offset:ruralCenter(r.village+200,r)+8,kind:'village-end'}];
      if(r.roundabout!==undefined)entries.push({progress:r.roundabout-65,offset:ruralCenter(r.roundabout-65,r)+8,kind:'roundabout'});
      if(r.signal!==undefined)entries.push({progress:r.signal-50,offset:ruralCenter(r.signal-50,r)+8,kind:'signal-ahead'});
      signs.push(...entries.filter(s=>s.progress>=start&&s.progress<end));
      const boxes=ruralBoxes(r).filter(b=>b.progress>=start&&b.progress<end);
      if(boxes.length){const models=new THREE.InstancedMesh(villageBox,villageMaterial,boxes.length);boxes.forEach((b,i)=>{instance(models,i,b.x,b.y,start-b.progress,b.width,b.height,b.length,b.yaw);models.setColorAt(i,new THREE.Color(b.color));});group.add(models);}
      for(const b of boxes.filter(b=>b.id.includes(':bakery-sign:'))){
        const board=new THREE.Mesh(bakerySignGeometry,this.villageLabels.bakery);
        board.position.set(b.x-.07*Math.cos(b.yaw),b.y,start-b.progress+.07*Math.sin(b.yaw));board.rotation.y=b.yaw-Math.PI/2;group.add(board);
      }
      const bus=r.village+76;
      const localSign=(p:number,offset:number,yaw:number,kind:'bus'|'yield'|'no-entry')=>{
        if(p<start||p>=end)return;
        const sign=new THREE.Group();sign.position.set(roadX(p,offset),0,start-p);sign.rotation.y=yaw;
        const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.scale.y=.75;pole.position.y=1.31;sign.add(pole);
        const board=new THREE.Mesh(villageSignGeometry,this.villageLabels[kind]);board.position.set(0,2.5,.09);sign.add(board);group.add(sign);
      };
      localSign(bus,ruralCenter(bus,r)+7,-Math.atan(roadSlope(bus)),'bus');
      localSign(r.village-76,ruralCenter(r.village-76,r)-7,Math.PI-Math.atan(roadSlope(r.village-76)),'bus');
      const j=interchange(r),exit=j.progress-9,reverseExit=j.progress+9;
      const returnYield=westReturnYield(r),returnBand=westReturnBand(returnYield,r)!;
      localSign(returnYield,returnBand[0]-1.2,Math.PI-Math.atan(roadSlope(returnYield)),'yield');
      // No entry into the exit ramps when approaching from the crossroad.
      localSign(exit,ruralCenter(exit,r)-ruralHalf(exit,r)-1.2,Math.PI-Math.atan(roadSlope(exit)),'no-entry');
      localSign(reverseExit,westBand(reverseExit,j)![1]+1.2,-Math.atan(roadSlope(reverseExit)),'no-entry');
      const addSignal=(x:number,p:number,y:number,yaw:number,ramps:boolean)=>{
        if(p<start||p>=end)return;
        const signal=new THREE.Group();signal.position.set(x,y,start-p);signal.rotation.y=yaw;
        const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.position.y=1.75;signal.add(pole);
        const housing=new THREE.Mesh(villageBox,lightCase);housing.scale.set(.48,1.12,.28);housing.position.y=3.05;signal.add(housing);
        const lamps=signalOn.map((mat,i)=>{const lamp=new THREE.Mesh(signalLampGeometry,mat);lamp.position.set(0,3.4-i*.35,.17);signal.add(lamp);return lamp;});group.add(signal);
        (group.userData.ruralSignals??=[]).push({id:r.id,lamps,side:ramps,interchange:true});
      };
      for(const [x,p,d] of [[j.east,exit,1],[j.west,reverseExit,-1]] as const){
        const band=d===1?ruralBands(p,r):undefined,west=d===-1?westBand(p,j):undefined;
        const edge=d===1?band![1][1]+1.2:west![0]-1.2;
        addSignal(roadX(p,edge),p,0,d===1?-Math.atan(roadSlope(p)):Math.PI-Math.atan(roadSlope(p)),true);
        for(const dir of [-1,1] as const){const sx=x-dir*10;addSignal(sx,j.progress-dir*6.4,0,dir===1?-Math.PI/2:Math.PI/2,false);}
      }
      for(const d of [-1,1] as const){
        const p=j.progress-d*8,yaw=d===1?-Math.atan(roadSlope(p)):Math.PI-Math.atan(roadSlope(p));
        localSign(p,WEST_COUNTRY+d*(COUNTRY_HALF+1.2),yaw,'yield');
        localSign(p,192+d*(COUNTRY_HALF+1.2),yaw,'yield');
      }
      if(r.signal===undefined)for(const dir of [1,-1]){const p=r.village-dir*5;localSign(p,ruralCenter(p,r)-dir*9,-dir*Math.PI/2,'yield');}
      if(r.signal!==undefined){for(const dir of [1,-1])for(const side of [false,true]){
        const p=side?r.signal-dir*5:r.signal-dir*7;if(p<start||p>=end)continue;
        const signal=new THREE.Group();signal.position.set(roadX(p,ruralCenter(p,r)+dir*(side?-9:ruralHalf(p,r)+1.2)),0,start-p);signal.rotation.y=side?-dir*Math.PI/2:-Math.atan(roadSlope(p))+(dir===-1?Math.PI:0);
        const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.position.y=1.75;signal.add(pole);
        const housing=new THREE.Mesh(villageBox,lightCase);housing.scale.set(.48,1.12,.28);housing.position.y=3.05;signal.add(housing);
        const lamps=signalOn.map((mat,i)=>{const lamp=new THREE.Mesh(signalLampGeometry,mat);lamp.position.set(0,3.4-i*.35,.17);signal.add(lamp);return lamp;});group.add(signal);
        (group.userData.ruralSignals??=[]).push({id:r.id,lamps,side});
      }}
    }
    for(const item of regulationSigns(start,end)) {
      let material=this.regulationMaterials.get(item.limit);
      if(!material){material=new THREE.MeshBasicMaterial({map:regulationTexture(item.limit),transparent:true});this.regulationMaterials.set(item.limit,material);}
      const model=new THREE.Group();model.position.set(roadX(item.progress,item.offset),0,start-item.progress);
      model.rotation.y=item.transverse?-item.direction*Math.PI/2:-Math.atan(roadSlope(item.progress))+(item.direction===-1?Math.PI:0);
      const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.scale.y=.72;pole.position.y=1.26;model.add(pole);
      const board=new THREE.Mesh(regulationGeometry,material);board.position.set(0,2.55,.1);model.add(board);group.add(model);
    }
    for(const camera of speedCameras(start,end)) {
      const model=new THREE.Group();model.position.set(roadX(camera.progress,camera.offset),0,start-camera.progress);
      model.rotation.y=-Math.atan(roadSlope(camera.progress))+(camera.direction===-1?Math.PI:0);
      const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.scale.y=.85;pole.position.y=1.49;model.add(pole);
      const housing=new THREE.Mesh(villageBox,cameraBodyMaterial);housing.scale.set(.52,.8,.42);housing.position.y=2.85;model.add(housing);
      for(const y of [2.7,2.99]){const lens=new THREE.Mesh(cameraLensGeometry,cameraLensMaterial);lens.position.set(0,y,.215);model.add(lens);}group.add(model);
    }
    const destinations=[...destinationSigns(start,end),...interchangeSigns(start,end),...extensionSigns(start,end)];
    for(const item of destinations){
      const key=JSON.stringify([item.lines,!!item.blue]);
      let material=this.destinationMaterials.get(key);
      if(!material){material=new THREE.MeshBasicMaterial({map:destinationTexture(item.lines,!!item.blue)});this.destinationMaterials.set(key,material);}
      const model=new THREE.Group();model.position.set(roadX(item.progress,item.offset),0,start-item.progress);
      model.rotation.y=item.yaw??(-Math.atan(roadSlope(item.progress))+(item.direction===-1?Math.PI:0));
      const back=new THREE.Mesh(signBackGeometry,signBackMaterial);back.position.y=4.1;model.add(back);
      const board=new THREE.Mesh(signGeometry,material);board.position.set(0,4.1,.05);model.add(board);
      for(const x of [-1.7,1.7]){const pole=new THREE.Mesh(signPoleGeometry,postMaterial);pole.position.set(x,1.75,0);model.add(pole);}
      group.add(model);
    }
    // Existing decorative signs must not stand inside the new road or obscure exit signs.
    if (kind && !tunnelAt(start+100) && !serviceSection(start + 100) && !signs.length && !destinations.length && !garageExitOpening(start+100) && !ruralRoutes(start+100,start+100).some(r=>garageExitRampBand(start+100,r))) signs.push({ progress: start + 100, offset: ROAD_HALF + 7.8, kind });
    for (const { progress: s, offset, kind, direction } of signs) {
      const sign = new THREE.Group();
      sign.position.set(roadX(s, offset), 0, start - s);
      sign.rotation.y = -Math.atan(roadSlope(s))+(direction===-1?Math.PI:0);
      const back = new THREE.Mesh(signBackGeometry, signBackMaterial);
      back.position.set(0, 4.1, 0); sign.add(back);
      const board = new THREE.Mesh(signGeometry, this.signs[kind]);
      board.position.set(0, 4.1, 0.05); sign.add(board);
      for (const x of [-1.7, 1.7]) {
        const pole = new THREE.Mesh(signPoleGeometry, postMaterial);
        pole.position.set(x, 1.75, 0); sign.add(pole);
      }
      group.add(sign);
    }
    const rng = seededRandom(index + 4812);
    const count = 44;
    const MAIN_TREE_CLEARANCE=ROAD_HALF+14;
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunk, count);
    const conifers = new THREE.InstancedMesh(leafGeometry, leaf, count / 2);
    const upperConifers = new THREE.InstancedMesh(leafGeometry, leaf, count / 2);
    const crowns = new THREE.InstancedMesh(crownGeometry, leaf, count / 2 * 4);
    const shadows = new THREE.InstancedMesh(shadowGeometry, shadowMaterial, count);
    const palette = [0x355e36, 0x456f3a, 0x577e43, 0x2e5942];
    for (let i = 0; i < count; i++) {
      const s = start + rng() * LENGTH;
      const side = i % 4 < 2 ? 1 : -1;
      const spacing = rng() * 80;
      let x = side > 0 ? Math.max(roadCenter(s) + 21, roadX(s, outerRailOffset(s)) + 9) + spacing : Math.min(roadCenter(s)-48,roadX(s,oppositeOuterRailOffset(s))-9)-spacing;
      const rural=ruralAt(s);
      if(rural&&side>0){
        const [left,right]=ruralBands(s,rural), forest=Math.floor((s-rural.exit)/320)%2!==0;
        // Leave the approaches, buildings and open fields clear. Trees cluster
        // beside the rural road on forest sections instead of on the asphalt.
        if(Math.abs(s-rural.village)<245||Math.min(s-rural.exit,rural.merge-s)<150||!forest)x=roadX(s,right[1]+65)+spacing*.4;
        else x=roadX(s,i%4===0?left[0]-9-spacing*.35:right[1]+9+spacing*.35);
        x=Math.max(x,roadX(s,MAIN_TREE_CLEARANCE));
        const scenic=scenicBand(s,rural);
        if(scenic){const hamlet=Math.abs(s-scenicRoute(rural).village)<140;
          if(x>roadX(s,scenic[0]-(hamlet?22:12))&&x<roadX(s,scenic[1]+(hamlet?22:12)))x=roadX(s,scenic[1]+(hamlet?27:15))+spacing*.3;
        }
      }
        if(tunnelAt(s)&&roadOffset(x,s)>TUNNEL_LEFT-16&&roadOffset(x,s)<TUNNEL_RIGHT+16)x=roadX(s,side>0?TUNNEL_RIGHT+19:TUNNEL_LEFT-19);
        if(garageSceneryClear(s,x,10))x=roadCenter(s)+side*(side>0?435:245);
        if(interchangeSceneryClear(s,x,10))x=side>0?roadCenter(s)+315+spacing:roadX(s,WEST_COUNTRY-COUNTRY_HALF-17)-spacing*.3;
      const scale = 0.75 + rng() * 1.5;
      x=clearSceneryX(s,x,scale*2.5,scale*2.5,side)??(roadCenter(s)+side*900);
      instance(trunks, i, x, 1.3 * scale, start - s, scale, scale, scale);
      const angle = rng() * Math.PI;
      const color = new THREE.Color(palette[i % palette.length]);
      if (i % 2 === 0) {
        instance(conifers, i / 2, x, 3.1 * scale, start - s, scale, scale, scale, angle);
        instance(upperConifers, i / 2, x, 4.9 * scale, start - s, scale * .72, scale * .8, scale * .72, angle);
        conifers.setColorAt(i / 2, color); upperConifers.setColorAt(i / 2, color.clone().multiplyScalar(1.13));
      } else {
        const j = (i - 1) / 2;
        instance(crowns, j*4, x, 3.7 * scale, start - s, 1.65 * scale, 2.1 * scale, 1.5 * scale, angle);
        crowns.setColorAt(j*4, color);
        for(let l=0;l<3;l++){const a=angle+l*Math.PI*2/3;
          instance(crowns,j*4+l+1,x+Math.cos(a)*1.05*scale,(3.65+l*.19)*scale,start-s+Math.sin(a)*.95*scale,1.35*scale,1.45*scale,1.25*scale,a);
          crowns.setColorAt(j*4+l+1,color.clone().multiplyScalar(.95+l*.085));
        }
      }
      instance(shadows, i, x + scale * 1.3, -0.012, start - s - scale * 1.2, scale * 2.5, 1, scale * 2.0);
    }
    group.add(trunks, conifers, upperConifers, crowns, shadows);
    const hills = new THREE.InstancedMesh(hillGeometry, hillMaterial, 6);
    for (let i = 0; i < 6; i++) {
      const s = start + rng() * LENGTH;
      const side = i % 2 ? 1 : -1;
      let x=roadCenter(s) + side * ((side>0&&ruralAt(s)?340:125) + rng() * 45);
      if(tunnelsNear(s-90,s+90).length)x=roadX(s,side>0?TUNNEL_RIGHT+145:TUNNEL_LEFT-145);
      if(garageSceneryClear(s,x,95))x=roadCenter(s)+side*(side>0?535:320);
      if(interchangeSceneryClear(s,x,95))x=roadCenter(s)+side*(side>0?385:300);
      const rx=45+rng()*30,ry=14+rng()*22,rp=45+rng()*40;
      const clear=clearSceneryX(s,x,rx,rp,side);
      instance(hills,i,clear??x,-8,start-s,clear===undefined?0:rx,clear===undefined?0:ry,clear===undefined?0:rp);
      hills.setColorAt(i, new THREE.Color(i % 2 ? 0x829956 : 0x738d58));
    }
    group.add(hills);
    addServiceModels(group, start, end);
    return group;
  }
}
