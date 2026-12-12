import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime} from '../shared/physics.js';
import {panels,fracture,clearToRestore} from '../shared/dock.js';

test('street level support opens a traversable gap and roof falls with it',async()=>{
  const runtime=await PhysicsRuntime.create();
  try{
    const origin={x:18,y:5.1,z:44};
    const hit=runtime.dockTarget(origin,0,-.035);
    assert.equal(panels[hit]?.kind,'shop');
    assert.equal(runtime.canOccupy(18,5.1,34),false);
    const broken=new Set<number>();
    const ids=fracture(hit,broken);
    assert.equal(ids.length,5);
    assert.equal(panels[ids.at(-1)!].kind,'roof');
    assert.deepEqual(fracture(hit,broken),[]);
    runtime.syncDock(broken);
    assert.equal(runtime.canOccupy(18,5.1,34),true);
    assert.equal(runtime.canOccupy(20.8,5.1,34),false);
    assert.equal(runtime.dockTarget(origin,0,-.035),-1);
    assert.equal(clearToRestore([{x:18,z:34}]),false);
    assert.equal(clearToRestore([origin]),true);
    runtime.syncDock(new Set());
    assert.equal(runtime.canOccupy(18,5.1,34),false);
  }finally{runtime.free();}
});
test('fascia carries no floors and upper damage leaves lower floors intact',()=>{
  const broken=new Set<number>();
  assert.deepEqual(fracture(1,broken),[1]);
  assert.deepEqual(fracture(3,broken),[3,4]);
  assert.deepEqual(fracture(0,broken),[0,2]);
});
