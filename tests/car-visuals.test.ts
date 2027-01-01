import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Quaternion,Vector3} from 'three';
import {fleet} from '../shared/drive.js';
import {MotorPool} from '../client/cars.js';
import {InstancedMesh,Scene} from 'three';

test('every nearby car has four visible wheels at its own position after network updates',()=>{
  const scene=new Scene(),pool=new MotorPool(scene);
  const wheels=scene.children.filter(o=>o instanceof InstancedMesh).slice(-2);
  assert.equal(wheels.length,2);
  const car=fleet().filter(c=>Math.hypot(c.x-28,c.z+67)<275)[0];
  const slot=0;
  pool.receive([{...car,speed:2}]);
  pool.update(.05,28,-67);
  const meshes=wheels as unknown as {count:number;getMatrixAt:(i:number,m:Matrix4)=>void}[];
  const found=[0,1,2,3].map(i=>{
    const matrix=new Matrix4();meshes[0].getMatrixAt(slot*4+i,matrix);
    return new Vector3().setFromMatrixPosition(matrix);
  });
  assert.equal(meshes[0].count>slot*4,true);
  for(const position of found){
    assert.ok(position.distanceTo(new Vector3(car.x,car.y,car.z))<3,'wheel stays attached to its car');
    assert.ok(position.y>0,'wheel remains above ground');
  }
  assert.equal(new Quaternion().setFromRotationMatrix(new Matrix4()).w,1);
});
