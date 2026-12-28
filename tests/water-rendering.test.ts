import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {LAKE} from '../shared/frontier-data.js';

test('lake CircleGeometry world transform remains centered on Mirror Lake',()=>{
  const mesh=new THREE.Mesh(new THREE.CircleGeometry(1,128));
  mesh.rotation.x=-Math.PI/2;mesh.scale.set(LAKE.rx,LAKE.rz,1);mesh.position.set(LAKE.x,LAKE.y,LAKE.z);mesh.updateMatrixWorld(true);
  for(const local of [new THREE.Vector3(0,0,0),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0)]){
    const world=local.clone().applyMatrix4(mesh.matrixWorld);
    assert.ok(Math.abs(world.y-LAKE.y)<1e-8,'lake stays at its water elevation');
    assert.ok(Math.hypot(world.x-LAKE.x,world.z-LAKE.z)<=Math.max(LAKE.rx,LAKE.rz)+1e-5);
  }
});
