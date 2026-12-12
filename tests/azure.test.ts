import assert from 'node:assert/strict';
import test from 'node:test';
import {BUILDINGS,buildingsForChunk} from '../shared/city.js';
import {fixtures} from '../shared/boulevard.js';
import {CHUNK_SIZE,SPAWN,terrainHeight} from '../shared/world.js';
import {ridgeX,ridgeY} from '../shared/atlas.js';
import {EYE_HEIGHT,PhysicsRuntime,groundHeight} from '../shared/physics.js';

test('coastal parcels are owned by one tile and street fixtures clear all buildings',()=>{
  assert.ok(BUILDINGS.length>3900);
  const ids=new Set<string>();
  for(const b of BUILDINGS){
    assert.ok(!ids.has(b.id));ids.add(b.id);
    assert.ok(buildingsForChunk(Math.round(b.x/CHUNK_SIZE),Math.round(b.z/CHUNK_SIZE)).includes(b));
  }
  assert.ok(fixtures.length>4000);
  for(const p of fixtures){
    for(const b of BUILDINGS){
      if(Math.abs(b.x-p.x)>b.w/2||Math.abs(b.z-p.z)>b.d/2)continue;
      for(const r of b.rings){
        let inside=false;
        for(let i=0,j=r.length-2;i<r.length;j=i,i+=2)
          if((r[i+1]>p.z)!==(r[j+1]>p.z)&&p.x<r[i]+(r[j]-r[i])*(p.z-r[i+1])/(r[j+1]-r[i+1]))inside=!inside;
        assert.ok(!inside,JSON.stringify([p,b.id]));
      }
    }
  }
});
test('mountain road centreline follows its grade all the way to the summit',()=>{
  for(let z=-1300;z>=-1800;z-=3)assert.ok(Math.abs(terrainHeight(ridgeX(z),z)-ridgeY(z))<.001);
});
test('the main promenade provides an unobstructed walk from spawn into the hotel',async()=>{
  const runtime=await PhysicsRuntime.create();
  const p={...SPAWN,y:groundHeight(SPAWN.x,SPAWN.z)+EYE_HEIGHT,vy:0,grounded:true,jumpHeld:false};
  try{
    assert.ok(runtime.canOccupy(p.x,p.y,p.z));
    for(let i=0;i<143;i++){
      runtime.updateScenery([p]);
      runtime.move('visitor',p,{type:'input',seq:i,forward:1,strafe:0,yaw:0,sprint:true,jump:false},.05);
    }
    assert.ok(p.z< -130,'blocked at '+p.z);
  }finally{runtime.free();}
});
