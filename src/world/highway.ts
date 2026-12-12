import { addGarageExitModels } from '../rendering/garage-exit-models.ts';
import { garageExitHoles, garageExitOpening, garageExitRampBand } from '../core/garage-exit.ts';
import { groundRectangles } from '../core/terrain-holes.ts';
import { clearSceneryX } from '../core/terrain-clearance.ts';
import { addTunnelModels } from '../rendering/tunnel-models.ts';
import { tunnelAt, tunnelsNear, TUNNEL_LEFT, TUNNEL_RIGHT, TUNNEL_ROOF, TUNNEL_WALL } from '../core/tunnel.ts';
import { garageHole, garagesNear, garageSceneryClear } from '../core/garage.ts';
import { addGarageModels } from '../rendering/garage-models.ts';
import { roadOffset } from '../core/driving.ts';
import { bridgeMesh, bridgeSupports, interchange, interchangeAt, interchanges, westBand, westOpening, eastEntryBand, eastOpening, EAST_ENTRY_START, bridgeJunction, interchangeSceneryClear, WEST_COUNTRY, COUNTRY_HALF, crossroadEnds, eastThroughBand } from '../core/interchange.ts';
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
const grass = new THREE.MeshLambertMaterial({ color: 0xffffff });
const verge = new THREE.MeshLambertMaterial({ color: 0x7c8b68 });
const asphalt = new THREE.MeshPhongMaterial({ color: 0xb4b4b4, specular: 0x000000, shininess: 18 });
const dryAsphalt = new THREE.MeshPhongMaterial({ color:0xb4b4b4,specular:0x000000,shininess:18 });
const dryShoulder = new THREE.MeshPhongMaterial({ color:0xd1d1d1,specular:0x000000,shininess:18 });
const shoulder = new THREE.MeshPhongMaterial({ color: 0xd1d1d1, specular: 0x000000, shininess: 18 });
const white = new THREE.MeshBasicMaterial({ color: 0xe9ece6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
const rail = new THREE.MeshLambertMaterial({ color: 0xb0b9bb, side: THREE.DoubleSide });
const trunk = new THREE.MeshLambertMaterial({ color: 0x79583d });
const leaf = new THREE.MeshLambertMaterial({ color: 0xffffff });
const trunkGeometry = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 5);
const leafGeometry = new THREE.ConeGeometry(1.6, 4.5, 7);
const postGeometry = new THREE.BoxGeometry(0.13, 0.85, 0.13);
const postMaterial = new THREE.MeshLambertMaterial({ color: 0x7e8c90 });
const hillGeometry = new THREE.SphereGeometry(1, 12, 7);
const hillMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff });
const bridgeConcrete = new THREE.MeshLambertMaterial({color:0x9ca5a7});
const bridgeDeckMaterial = new THREE.MeshPhongMaterial({color:0x65696b,specular:0x101010,shininess:8});
const fieldMaterial = new THREE.MeshLambertMaterial({color:0xa5a15e});
const pavementMaterial = new THREE.MeshLambertMaterial({color:0xb9b7ad});
const villageBox = new THREE.BoxGeometry(1,1,1);
const villageMaterial = new THREE.MeshLambertMaterial({color:0xffffff});
const lightCase = new THREE.MeshLambertMaterial({color:0x202526});
const signalLampGeometry = new THREE.SphereGeometry(.14, 8, 6);
const signalOn = [0xff3030,0xffc01c,0x42ff69].map(color=>new THREE.MeshBasicMaterial({color}));
const bakerySignGeometry=new THREE.PlaneGeometry(3.95,.63);
const villageSignGeometry=new THREE.PlaneGeometry(.75,.75);
const regulationGeometry = new THREE.PlaneGeometry(1.05,1.05);
const cameraLensGeometry = new THREE.CircleGeometry(.105,12);
const cameraBodyMaterial = new THREE.MeshLambertMaterial({color:0x9ba4a8});
const cameraLensMaterial = new THREE.MeshBasicMaterial({color:0x26333a});
const signalOff = new THREE.MeshLambertMaterial({color:0x252b26});
const dummy = new THREE.Object3D();
const crownGeometry = new THREE.IcosahedronGeometry(1, 1);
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
    return mesh;
  }
}
function instance(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rotation = 0): void {
  dummy.position.set(x, y, z); dummy.rotation.set(0, rotation, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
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
    grass.map = surfaceTexture('grass');
    asphalt.map = shoulder.map = dryAsphalt.map = dryShoulder.map = surfaceTexture('asphalt');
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
    asphalt.color.setHex(profile.roadColor); bridgeDeckMaterial.color.setHex(profile.roadColor); shoulder.color.setHex(profile.shoulderColor);
    const specular = mixColor(0x000000, 0x565c65, profile.wetness);
    asphalt.specular.setHex(specular); bridgeDeckMaterial.specular.setHex(specular); shoulder.specular.setHex(specular);
    asphalt.shininess = shoulder.shininess = 18 + 30 * profile.wetness;
    white.color.setHex(profile.markingColor);
    for (const sign of [...Object.values(this.signs), ...this.regulationMaterials.values(), ...this.destinationMaterials.values()]) sign.color.setHex(mixColor(0xa4a9b4, 0xffffff, light));
  }
  update(progress: number, origin: number, time = 0,direction:1|-1=1): void {
    const {first,last}=roadChunkWindow(progress,direction);
    for (const [index, group] of this.chunks) {
      if (index < first || index > last) {
        this.scene.remove(group);
        // Strip geometries are owned by this chunk. Instanced meshes share geometry and materials.
        group.traverse(obj => { if (obj instanceof THREE.InstancedMesh) obj.dispose(); else if (obj instanceof THREE.Mesh && obj.userData.ownsGeometry) obj.geometry.dispose(); });
        this.chunks.delete(index);
      }
    }
    for (let index = first; index <= last; index++) {
      let group = this.chunks.get(index);
      if (!group) { group = this.create(index); this.chunks.set(index, group); this.scene.add(group); }
      group.position.z = origin - index * LENGTH;
      const signals = group.userData.ruralSignals as {id:number;lamps:THREE.Mesh[];side?:boolean}[] | undefined;
      for (const signal of signals ?? []) {
        const phase=signal.side?villageSideSignalPhase(time,signal.id):ruralSignalPhase(time,signal.id);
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
    const garages=garagesNear(start,end),holes=[...garages.map(garageHole),...garageExitHoles(start,end)];
    const terrain=new Strip(start);
    // Use road-relative outer boundaries, but exact global coordinates for
    // both excavation edges. Split at every overlapping opening.
    const cuts=[start,end,...holes.flatMap(h=>[Math.max(start,h.from),Math.min(end,h.to)]).filter(p=>p>=start&&p<=end)].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];if(b<=a)continue;
      if(!holes.some(h=>h.from<b&&h.to>a)){terrain.add(a,b,-230,470,-.025);continue;}
      for(const rect of groundRectangles(a,b,-1000,1000,holes)){
        const l=rect.left===-1000?-230:roadOffset(rect.left,a),r=rect.right===1000?470:roadOffset(rect.right,a);
        const el=rect.left===-1000?-230:roadOffset(rect.left,b),er=rect.right===1000?470:roadOffset(rect.right,b);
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
      for(const edge of [-COUNTRY_HALF,COUNTRY_HALF])if(!junction||edge<0)westMarks.add(p,p+SAMPLE,WEST_COUNTRY+edge-.065,WEST_COUNTRY+edge+.065,.039);
      if(!junction&&Math.floor(p/SAMPLE)%3===0)westMarks.add(p,p+SAMPLE,WEST_COUNTRY-.065,WEST_COUNTRY+.065,.039);
    }
    // Two-way eastern continuation joins the next transverse junction.
    for(let p=start;p<end;p++){
      const a=eastThroughBand(p),b=eastThroughBand(p+1);if(!a||!b)continue;
      westRoad.add(p,p+1,a[0],a[1],.031,.031,b[0],b[1]);
      const rural=ruralAt(p),overlap=rural&&ruralBands(p,rural).some(v=>a[0]<=v[1]&&a[1]>=v[0]);
      if(overlap)continue;
      for(const edge of [0,1] as const){const d=edge===0?.12:-.12;westMarks.add(p,p+1,a[edge]+d-.06,a[edge]+d+.06,.041,.041,b[edge]+d-.06,b[edge]+d+.06);}
      if(((p%10)+10)%10<4)westMarks.add(p,p+1,(a[0]+a[1])/2-.06,(a[0]+a[1])/2+.06,.041,.041,(b[0]+b[1])/2-.06,(b[0]+b[1])/2+.06);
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
      const mouths=[j.west,j.east,left+COUNTRY_HALF,right-COUNTRY_HALF];
      for(const [l,h] of [[left,j.west],[j.east,right]] as const){
        const a=Math.max(start,j.progress-5),b=Math.min(end,j.progress+5);
        if(a<b)westRoad.add(a,b,roadOffset(l,a),roadOffset(h,a),.030,.030,roadOffset(l,b),roadOffset(h,b));
        for(const z of [-4.7,4.7]){
          const p=j.progress+z;if(p>=start&&p+.12<=end)for(let x=l;x<h;x+=2){const q=Math.min(h,x+2);if(mouths.some(m=>Math.abs((x+q)/2-m)<10))continue;westMarks.add(p,p+.12,roadOffset(x,p),roadOffset(q,p),.040,.040,roadOffset(x,p+.12),roadOffset(q,p+.12));}
        }
        // Leave the ramp junctions unmarked, so no solid lines cross turning paths.
        for(let x=l+10;x<h-10;x+=12){const p=j.progress-.065;if(p>=start&&p+.13<=end)westMarks.add(p,p+.13,roadOffset(x,p),roadOffset(Math.min(x+5,h-10),p),.041,.041,roadOffset(x,p+.13),roadOffset(Math.min(x+5,h-10),p+.13));}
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
    for(const r of ruralRoutes(start,end))for(const d of [100,220])arrow(r.merge-d,ruralCenter(r.merge-d,r),1);
    group.add(westRoad.mesh(asphalt),westMarks.mesh(white));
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
      const left=westOpening(s)&&west?west[0]:oppositeOuterRailOffset(s);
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
      const j=interchange(r),exit=j.progress-9,reverseExit=j.progress+9;
      localSign(exit,ruralCenter(exit,r)+ruralHalf(exit,r)+1.2,-Math.atan(roadSlope(exit)),'yield');
      localSign(reverseExit,westBand(reverseExit,j)![0]-1.2,Math.PI-Math.atan(roadSlope(reverseExit)),'yield');
      localSign(exit,ruralCenter(exit,r)-ruralHalf(exit,r)-1.2,Math.PI-Math.atan(roadSlope(exit)),'no-entry');
      localSign(reverseExit,westBand(reverseExit,j)![1]+1.2,-Math.atan(roadSlope(reverseExit)),'no-entry');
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
    const crowns = new THREE.InstancedMesh(crownGeometry, leaf, count / 2);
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
        instance(crowns, j, x, 3.5 * scale, start - s, 2.1 * scale, 2.3 * scale, 1.9 * scale, angle);
        crowns.setColorAt(j, color);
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
