import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addTunnelModels } from '../../src/rendering/tunnel-models.ts';
import { motorwayTunnel, TUNNEL_LAMP_SPACING } from '../../src/core/tunnel.ts';
import { tunnelMesh } from '../../src/core/tunnel-geometry.ts';
import { CHUNK_LENGTH } from '../../src/core/scenery.ts';

test('interior chunk uses shared shell geometry and two bounded lamp batches',()=>{
  const t=motorwayTunnel(0),start=t.start+CHUNK_LENGTH,end=start+CHUNK_LENGTH;
  const group=new THREE.Group();addTunnelModels(group,start,end);
  assert.equal(group.children.length,3);
  const shell=group.children[0] as THREE.Mesh;
  assert.equal(shell.userData.ownsGeometry,true);
  assert.deepEqual(shell.geometry.getAttribute('position').array,tunnelMesh(start,end,start).vertices);
  for(const batch of group.children.slice(1)){
    assert.ok(batch instanceof THREE.InstancedMesh);assert.equal(batch.count,2*CHUNK_LENGTH/TUNNEL_LAMP_SPACING);
  }
  const outside=new THREE.Group();addTunnelModels(outside,0,CHUNK_LENGTH);assert.equal(outside.children.length,0);
});
