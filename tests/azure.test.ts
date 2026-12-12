import assert from 'node:assert/strict';
import test from 'node:test';
import {BUILDINGS,buildingsForChunk} from '../shared/city.js';
import {fixtures} from '../shared/boulevard.js';
import {CHUNK_SIZE,SPAWN,terrainHeight} from '../shared/world.js';
import {ridgeX,ridgeY} from '../shared/atlas.js';
import {EYE_HEIGHT,PhysicsRuntime,groundHeight} from '../shared/physics.js';

test('coastal parcels are owned by one tile and street fixtures clear all buildings',()=>{
  assert.ok(BUILDINGS.length>900);
  const ids=new Set<string>();
  for(const b of BUILDINGS){
    assert.ok(!ids.has(b.id));ids.add(b.id);
    assert.ok(buildingsForChunk(Math.round(b.x/CHUNK_SIZE),Math.round(b.z/CHUNK_SIZE)).includes(b));
  }
  for(const p of fixtures){
    assert.ok(!BUILDINGS.some(b=>Math.abs(b.x-p.x)<(p.w+b.w)/2&&Math.abs(b.z-p.z)<(p.d+b.d)/2));
  }
});
test('mountain road centreline follows its grade all the way to the summit',()=>{
  for(let z=-840;z>=-1800;z-=3)assert.ok(Math.abs(terrainHeight(ridgeX(z),z)-ridgeY(z))<.001);
});
test('the main promenade provides an unobstructed walk from spawn into the hotel',async()=>{
  const runtime=await PhysicsRuntime.create();
  const p={...SPAWN,y:groundHeight(SPAWN.x,SPAWN.z)+EYE_HEIGHT,vy:0,grounded:true,jumpHeld:false};
  try{
    assert.ok(runtime.canOccupy(p.x,p.y,p.z));
    for(let i=0;i<258;i++){
      runtime.updateScenery([p]);
      runtime.move('visitor',p,{type:'input',seq:i,forward:1,strafe:0,yaw:0,sprint:true,jump:false},.05);
    }
    assert.ok(p.z< -130,'blocked at '+p.z);
  }finally{runtime.free();}
});
