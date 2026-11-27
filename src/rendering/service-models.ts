import * as THREE from 'three';
import { serviceArea, serviceAreaIds } from '../core/service-area.ts';

/** Shared resources, used by chunk-owned instance batches. No model downloads. */
const cube = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
const signGeometry = new THREE.PlaneGeometry(1, 1);
const signMaterials = new Map<string, THREE.MeshBasicMaterial>();
function signMaterial(text: string): THREE.MeshBasicMaterial {
  let result = signMaterials.get(text);
  if (!result) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.fillStyle = '#126d7b'; ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 32, 496);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    result = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    signMaterials.set(text, result);
  }
  return result;
}
/** Exactly one chunk owns each object (by its centre); the surrounding chunks
 * stream before the object is reached. One instance batch per occupied chunk. */
export function addServiceModels(group: THREE.Group, start: number, end: number): void {
  const areas = serviceAreaIds(start, end).map(serviceArea);
  const boxes = areas.flatMap(area => area.boxes).filter(b => b.progress >= start && b.progress < end);
  if (boxes.length) {
    const batch = new THREE.InstancedMesh(cube, material, boxes.length);
    const dummy = new THREE.Object3D();
    boxes.forEach((b, i) => {
      dummy.position.set(b.x, b.y, start - b.progress); dummy.rotation.y = b.yaw;
      dummy.scale.set(b.width, b.height, b.length); dummy.updateMatrix();
      batch.setMatrixAt(i, dummy.matrix); batch.setColorAt(i, new THREE.Color(b.color));
    });
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    batch.computeBoundingSphere(); group.add(batch);
  }
  for (const s of areas.flatMap(area => area.signs).filter(s => s.progress >= start && s.progress < end)) {
    const mesh = new THREE.Mesh(signGeometry, signMaterial(s.text));
    mesh.position.set(s.x, s.y, start - s.progress); mesh.rotation.y = s.yaw;
    mesh.scale.set(s.width, s.height, 1); group.add(mesh);
  }
}
