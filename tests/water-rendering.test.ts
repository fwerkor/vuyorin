import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {LAKE} from '../shared/frontier-data.js';
import {WORLD_LIMIT} from '../shared/world.js';

test('lake CircleGeometry world transform remains centered on Mirror Lake',()=>{
  const mesh=new THREE.Mesh(new THREE.CircleGeometry(1,128));
  mesh.rotation.x=-Math.PI/2;mesh.scale.set(LAKE.rx,LAKE.rz,1);mesh.position.set(LAKE.x,LAKE.y,LAKE.z);mesh.updateMatrixWorld(true);
  for(const local of [new THREE.Vector3(0,0,0),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0)]){
    const world=local.clone().applyMatrix4(mesh.matrixWorld);
    assert.ok(Math.abs(world.y-LAKE.y)<1e-8,'lake stays at its water elevation');
    assert.ok(Math.hypot(world.x-LAKE.x,world.z-LAKE.z)<=Math.max(LAKE.rx,LAKE.rz)+1e-5);
  }
});

test('the sea reaches the far southern shoreline rather than stopping inland',()=>{
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_LIMIT*2,WORLD_LIMIT+2400));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(0,.025,(WORLD_LIMIT-2400)/2);
  mesh.updateMatrixWorld(true);
  const point=new THREE.Vector3(0,-(WORLD_LIMIT+2400)/2,0).applyMatrix4(mesh.matrixWorld);
  assert.equal(point.z,WORLD_LIMIT);
  assert.ok(Math.abs(point.y-.025)<1e-6);
});
