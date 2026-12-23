import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {paintMaterial,detailGlass} from './realistic-materials.ts';
import { MAX_SCENE_TRAFFIC, trafficPose } from '../traffic/traffic.ts';
import type { TrafficVehicle, VehicleKind } from '../traffic/traffic.ts';

type PartType = 'paint' | 'glass' | 'trim' | 'tire' | 'rim' | 'red' | 'white' | 'plate' | 'cabin' | 'shadow' | 'indicator';
interface Part {
  type: PartType;
  position: [number, number, number];
  size: [number, number, number];
  color?: number;
}
const part = (type: PartType, x: number, y: number, z: number, w: number, h: number, l: number, color?: number): Part =>
  ({ type, position: [x, y, z], size: [w, h, l], color });
const wheels = (x: number, y: number, z: number, radius: number, width: number): Part[] => [-1, 1].flatMap(side => [
  part('tire', side * x, y, z, width, radius * 2, radius * 2),
  part('rim', side * (x + width * .51), y, z, .025, radius * 1.18, radius * 1.18),
]);

/** Original low-poly vehicle dimensions in metres; local forward is -Z. */
function passenger(hatch: boolean): Part[] {
  const l = hatch ? 4.0 : 4.65, w = 1.8, roofZ = hatch ? .12 : -.12;
  return [
    part('shadow', 0, .038, 0, w * 1.1, 1, l * 1.04),
    part('paint', 0, .65, 0, w, .68, l),
    part('trim', 0, .34, 0, w * .97, .17, l + .03),
    part('glass', 0, 1.12, roofZ, w * .87, .64, hatch ? 2.66 : 2.45),
    part('cabin', 0, 1.44, roofZ, w * .79, .10, hatch ? 2.0 : 1.75),
    part('trim', 0, .66, -l / 2 - .012, .85, .22, .03),
    ...Array.from({length:4},(_,i)=>part('plate',0,.59+i*.042,-l/2-.032,.74,.015,.013)),
    part('trim',0,.70,l/2+.033,w*.78,.035,.035),
    part('trim',0,1.43,roofZ-.52,w*.78,.055,.065),
    part('trim',0,1.43,roofZ+.64,w*.78,.055,.065),
    part('trim', 0, .45, -l / 2 - .02, 1.24, .12, .05),
    part('plate',0,.60,-l/2-.035,.46,.105,.026),
    part('paint',0,.79,-l*.32,w*.94,.18,l*.29),
    part('plate', 0, .60, l / 2 + .016, .46, .105, .026),
    ...[-1, 1].flatMap(side => [
      part('indicator', side * .78, .79, l / 2 + .040, .12, .12, .03),
      part('indicator', side * .78, .80, -l / 2 - .040, .12, .12, .03),
      part('red', side * .65, .79, l / 2 + .014, .36, .17, .04),
      part('white', side * .65, .80, -l / 2 - .014, .36, .16, .04),
      part('trim', side * .94, 1.06, -.78, .16, .12, .25),
      part('trim',side*.904,.87,.10,.018,.055,.27),
      part('trim',side*.904,.87,.95,.018,.055,.27),
      part('trim',side*.906,.52,0,.022,.035,l*.60),
    ]),
    ...wheels(.79, .34, -l * .30, .34, .23), ...wheels(.79, .34, l * .30, .34, .23),
  ];
}
function truck(): Part[] {
  return [
    part('shadow', 0, .038, 0, 2.8, 1, 15.0),
    part('trim', 0, .75, 0, 2.18, .38, 14.3),
    part('paint', 0, 1.75, -5.8, 2.48, 2.45, 3.0),
    part('glass', 0, 2.39, -7.32, 2.12, .78, .05),
    part('trim', 0, 1.12, -7.34, 1.6, .44, .07),
    part('cabin', 0, 2.72, -5.8, 2.28, .63, 2.8),
    part('paint', 0, 2.50, 1.65, 2.55, 2.95, 10.9, 0xd3d7d8),
    part('trim', 0, .85, 7.12, 2.48, .24, .13),
    part('plate', 0, .94, 7.20, .50, .12, .04),
    ...[-1, 1].flatMap(side => [
      part('glass', side * 1.25, 2.43, -6.34, .05, .70, 1.14),
      part('trim', side * 1.37, 2.24, -6.85, .23, .40, .19),
      part('indicator', side * 1.19, 1.05, 7.22, .14, .16, .03),
      part('indicator', side * 1.15, 1.15, -7.40, .14, .16, .03),
      part('red', side * 1.01, 1.05, 7.18, .32, .18, .05),
      part('white', side * .94, 1.15, -7.36, .38, .20, .05),
      part('trim', side * 1.29, 2.50, 1.65, .025, .075, 10.4),
    ]),
    ...[-6.2, -3.9, 3.9, 5.0, 6.1].flatMap(z => wheels(1.08, .51, z, .51, .31)),
  ];
}
/** Agricultural tractor: short bonnet, tall glazed cab and oversized rear tyres. */
function tractor(): Part[] {
  return [
    part('shadow', 0, .038, 0, 2.6, 1, 4.8),
    part('trim', 0, .76, 0, 1.65, .40, 4.5),
    part('paint', 0, 1.25, -1.28, 1.5, .9, 2.12),
    part('paint', 0, 1.13, .78, 1.7, .65, 1.72),
    part('glass', 0, 2.06, .60, 1.55, 1.24, 1.65),
    part('cabin', 0, 2.76, .60, 1.82, .18, 1.90),
    part('trim', .63, 2.0, -1.35, .10, 1.6, .10),
    part('plate', 0, 1.1, 2.23, .4, .12, .04),
    ...[-1, 1].flatMap(side => [
      part('paint', side * .94, 1.55, 1.25, .58, .17, 1.65),
      part('red', side * .92, 1.35, 2.04, .23, .16, .08),
      part('white', side * .57, 1.30, -2.37, .23, .16, .06),
      part('indicator', side * .97, 1.70, 2.04, .16, .14, .06),
      part('indicator', side * .70, 1.43, -2.38, .13, .14, .05),
    ]),
    ...wheels(.96, .76, 1.25, .76, .56), ...wheels(.89, .46, -1.45, .46, .35),
  ];
}
const MODELS: Record<VehicleKind, Part[]> = { sedan: passenger(false), hatchback: passenger(true), truck: truck(), tractor: tractor(), bus: [] };

/** A tapered passenger window volume instead of a completely rectangular cabin. */
function glassGeometry(): THREE.BufferGeometry {
  // Use plain boxes for truck panes too: taper is small and only affects upper edges.
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
    p.setX(i, p.getX(i) * .85); p.setZ(i, p.getZ(i) * .72);
  }
  p.needsUpdate = true; geometry.computeVertexNormals(); return geometry;
}

/** Shared instanced batches: bounded GPU allocations and at most eleven traffic draw calls. */
export class TrafficModels {
  private reducedVisibility = false;
  private readonly batches = new Map<PartType, THREE.InstancedMesh>();
  private readonly root = new THREE.Object3D();
  private readonly local = new THREE.Object3D();
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private wheelAngles=new Map<string,number>();
  constructor(scene: THREE.Scene) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const curved=new RoundedBoxGeometry(1,1,1,2,.095);
    const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 22).rotateZ(Math.PI / 2);
    // Alloy wheel face, drawn once; rotation is visible on the radial spokes.
    const pixels=new Uint8Array(128*128*4);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const dx=x-63.5,dy=y-63.5,r=Math.hypot(dx,dy),spoke=Math.abs(Math.sin(Math.atan2(dy,dx)*5))*r<3;
      const shade=r>57?65:r>45||r<14||spoke?190:61;
      const i=(y*128+x)*4;pixels.set([shade,Math.min(255,shade+7),Math.min(255,shade+11),255],i);
    }
    const alloy=new THREE.DataTexture(pixels,128,128);alloy.colorSpace=THREE.SRGBColorSpace;
    alloy.magFilter=THREE.LinearFilter;alloy.minFilter=THREE.LinearFilter;alloy.needsUpdate=true;
    const shadow = new THREE.CircleGeometry(.5, 16).rotateX(-Math.PI / 2);
    const specs: [PartType, THREE.BufferGeometry, THREE.Material][] = [
      ['paint', curved, paintMaterial(0xffffff)],
      ['cabin', curved, paintMaterial(0xffffff)],
      ['glass', glassGeometry(), detailGlass(0x263c4b)],
      ['trim', box, new THREE.MeshLambertMaterial({ color: 0x30363b })],
      ['tire', cylinder, new THREE.MeshLambertMaterial({ color: 0x202225 })],
      ['rim', cylinder, new THREE.MeshStandardMaterial({ color: 0xffffff,map:alloy,metalness:.55,roughness:.37 })],
      ['red', box, new THREE.MeshBasicMaterial({ color: 0xffffff })],
      ['white', box, new THREE.MeshBasicMaterial({ color: 0xffefc4 })],
      ['plate', box, new THREE.MeshBasicMaterial({ color: 0xe7e9e5 })],
      ['indicator', box, new THREE.MeshBasicMaterial({ color: 0xffffff })],
      ['shadow', shadow, new THREE.MeshBasicMaterial({ color: 0x21282a, transparent: true, opacity: .27, depthWrite: false })],
    ];
    for (const [type, geometry, material] of specs) {
      const maxParts = Math.max(...Object.values(MODELS).map(parts => parts.filter(p => p.type === type).length));
      const mesh = new THREE.InstancedMesh(geometry, material, (MAX_SCENE_TRAFFIC + 1) * (maxParts+(type==='paint'?1:0)));
      mesh.count = 0;
      // Streaming changes world positions each frame; static bounding spheres would become stale.
      mesh.frustumCulled = false;
      mesh.castShadow=type==='paint'||type==='cabin'||type==='tire';mesh.receiveShadow=type!=='shadow';
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (type === 'paint' || type === 'cabin' || type === 'red' || type === 'indicator') {
        mesh.setColorAt(0, this.color.set(0xffffff));
        mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
      }
      this.batches.set(type, mesh); scene.add(mesh);
    }
  }
  setReducedVisibility(value: boolean): void {
    this.reducedVisibility = value;
    (this.batches.get('white')!.material as THREE.MeshBasicMaterial).color.setHex(value ? 0xfff5df : 0xffefc4);
  }
  update(vehicles: readonly TrafficVehicle[], origin: number,dt=0): void {
    const nextAngles=new Map<string,number>();
    for (const mesh of this.batches.values()) mesh.count = 0;
    for (let i = 0; i < Math.min(vehicles.length, MAX_SCENE_TRAFFIC + 1); i++) {
      const vehicle = vehicles[i];
      const pose = trafficPose(vehicle, origin);
      const spin=((this.wheelAngles.get(vehicle.id)??0)+vehicle.speed*Math.max(0,Math.min(.1,dt))/.34)%(2*Math.PI);nextAngles.set(vehicle.id,spin);
      this.root.position.set(pose.x, pose.y+.025, pose.z);
      this.root.rotation.set((vehicle.posePitch??0)+Math.max(-.012,Math.min(.012,-vehicle.acceleration*.003)), pose.yaw, 0, 'YXZ'); this.root.updateMatrix();
      const base=MODELS[vehicle.kind];
      const role=vehicle.role==='taxi'?part('paint',0,1.67,0,.60,.21,.33,0xffd75a):vehicle.role==='emergency'?part('paint',0,1.72,0,1.25,.18,.35,0x307ed4):vehicle.role==='municipal'?part('paint',0,3.8,1.7,2.4,.15,9.7,0xde8b31):undefined;
      for (const p of role?[...base,role]:base) {
        const mesh = this.batches.get(p.type)!;
        this.local.position.set(...p.position); this.local.scale.set(...p.size); this.local.rotation.set(p.type==='tire'||p.type==='rim'?spin*.68/p.size[1]:0,0,0);this.local.updateMatrix();
        this.matrix.multiplyMatrices(this.root.matrix, this.local.matrix);
        mesh.setMatrixAt(mesh.count, this.matrix);
        if (p.type === 'paint' || p.type === 'cabin') mesh.setColorAt(mesh.count, this.color.set(p.color ?? vehicle.color));
        if (p.type === 'indicator') mesh.setColorAt(mesh.count, this.color.set((vehicle.hazardOn || (vehicle.indicatorOn && vehicle.indicator === Math.sign(p.position[0]))) ? 0xffb020 : 0x704019));
        if (p.type === 'red') mesh.setColorAt(mesh.count, this.color.set(vehicle.braking ? 0xff4032 : this.reducedVisibility ? 0xe52c23 : 0x9c241e));
        mesh.count++;
      }
    }
    this.wheelAngles=nextAngles;
    for (const mesh of this.batches.values()) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
