import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime,EYE_HEIGHT,groundHeight} from '../shared/physics.js';
import {plausiblePlayerPose} from '../shared/player-report.js';
import {idleCabin} from '../shared/elevator.js';
import {SPAWN} from '../shared/world.js';

const cabin=idleCabin();
test('client pose accepts normal movement and a delayed 50 ms report, rejects teleport and nonfinite positions',async()=>{
  const physics=await PhysicsRuntime.create();
  try{
    const y=groundHeight(SPAWN.x,SPAWN.z)+EYE_HEIGHT;
    const previous={x:SPAWN.x,y,z:SPAWN.z};
    const check=(x:number,z:number,seconds:number,grounded=true)=>plausiblePlayerPose(previous,{x,y,z,vy:0,grounded},seconds,cabin,(a,b,c)=>physics.canOccupy(a,b,c,'self'));
    physics.setActorPosition('self',previous);
    assert.equal(physics.canOccupy(SPAWN.x,y,SPAWN.z,'self'),true);
    assert.equal(check(SPAWN.x,SPAWN.z-.27,.05),true);
    assert.equal(check(SPAWN.x,SPAWN.z-1.35,.25),true);
    assert.equal(check(SPAWN.x,SPAWN.z-20,.05),false);
    assert.equal(plausiblePlayerPose(previous,{x:NaN,y,z:SPAWN.z,vy:0,grounded:true},.05,cabin,()=>true),false);
    assert.equal(check(SPAWN.x,SPAWN.z-2,0),false);
  }finally{physics.free();}
});

test('client pose accepts a real jump and rejects a floating grounded avatar',async()=>{
  const physics=await PhysicsRuntime.create();
  try{
    const floor=groundHeight(SPAWN.x,SPAWN.z),previous={x:SPAWN.x,y:floor+EYE_HEIGHT,z:SPAWN.z};
    assert.equal(plausiblePlayerPose(previous,{...previous,y:previous.y+.5,vy:4,grounded:false},.05,cabin,(x,y,z)=>physics.canOccupy(x,y,z)),true);
    assert.equal(plausiblePlayerPose(previous,{...previous,y:previous.y+7,grounded:true},.05,cabin,()=>true),false);
  }finally{physics.free();}
});
