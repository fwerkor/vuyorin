import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime,EYE_HEIGHT} from '../shared/physics.js';
import {MotorcycleWorld,MOTORCYCLE_ID} from '../shared/motorcycle.js';
import {DEFAULT_APPEARANCE} from '../shared/appearance.js';
import type {ClientInput,PlayerState} from '../shared/protocol.js';

const input:ClientInput={type:'input',seq:1,forward:0,strafe:0,yaw:0,sprint:false,jump:false,interact:false};
test('shared motorcycle accelerates, leans into turns, brakes and dismounts',async()=>{
  const physics=await PhysicsRuntime.create(),world=new MotorcycleWorld(physics);
  try{
    const b=world.bike,p:PlayerState={id:'rider',name:'Rider',x:b.x+2,y:b.y+EYE_HEIGHT,z:b.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);assert.equal(world.toggle(p).accepted,true);
    const start={x:b.x,z:b.z};
    for(let i=0;i<70;i++)world.step({...input,forward:1},.05,p);
    assert.ok(Math.hypot(b.x-start.x,b.z-start.z)>3,'bike moves under power');
    const yaw=b.yaw;
    for(let i=0;i<30;i++)world.step({...input,forward:1,strafe:1},.05,p);
    assert.ok(Math.abs(b.yaw-yaw)>.03);assert.ok(Math.abs(b.lean)>.005);
    assert.equal(world.toggle(p).accepted,false,'cannot dismount while moving');
    for(let i=0;i<90;i++)world.step({...input,jump:true},.05,p);
    assert.ok(Math.abs(b.speed)<.65);
    assert.equal(world.toggle(p).accepted,true);assert.equal(p.car,undefined);
  }finally{physics.free();}
});
test('motorcycle rejects a second rider and releases on disconnect',async()=>{
  const physics=await PhysicsRuntime.create(),world=new MotorcycleWorld(physics);
  try{
    const b=world.bike,p={id:'rider',name:'Rider',x:b.x+2,y:b.y+EYE_HEIGHT,z:b.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);assert.equal(world.toggle(p).accepted,true);
    assert.equal(world.toggle({...p,id:'other'}).accepted,false);
    world.release(p);assert.equal(p.car,undefined);assert.equal(b.driver,'');
    assert.equal(MOTORCYCLE_ID,12000);
  }finally{physics.free();}
});
