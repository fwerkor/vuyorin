import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime,EYE_HEIGHT} from '../shared/physics.js';
import {ShipWorld,SHIP_ID} from '../shared/ship.js';
import {DEFAULT_APPEARANCE} from '../shared/appearance.js';
import {canBoatFloat} from '../shared/watercraft.js';
import type {ClientInput,PlayerState} from '../shared/protocol.js';

const input:ClientInput={type:'input',seq:1,forward:0,strafe:0,yaw:0,sprint:false,jump:false,interact:false};
test('larger ship moves with heavy inertia, turns and cannot sail over land',async()=>{
  const physics=await PhysicsRuntime.create(),world=new ShipWorld(physics);
  try{
    const s=world.ship,p:PlayerState={id:'captain',name:'Captain',x:s.x+4,y:s.y+EYE_HEIGHT,z:s.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);assert.equal(world.toggle(p).accepted,true);assert.equal(p.car,SHIP_ID);
    const start={x:s.x,z:s.z};
    for(let i=0;i<140;i++)world.step({...input,forward:1},.05,p);
    assert.ok(Math.hypot(s.x-start.x,s.z-start.z)>5,'ship advances under propulsion');
    assert.ok(canBoatFloat(s.x,s.z));
    const yaw=s.yaw;
    for(let i=0;i<55;i++)world.step({...input,forward:1,strafe:1},.05,p);
    assert.ok(Math.abs(s.yaw-yaw)>.01);
    assert.equal(world.toggle(p).accepted,false,'deep-water exit refused');
    s.x=-2071;s.z=-2390;s.speed=0;world.idle(.05);
    assert.equal(world.toggle(p).accepted,true,'dock permits disembarkation');
    assert.equal(p.car,undefined);
  }finally{physics.free();}
});
test('ship has one captain and releases on disconnect',async()=>{
  const physics=await PhysicsRuntime.create(),world=new ShipWorld(physics);
  try{
    const s=world.ship,p={id:'captain',name:'Captain',x:s.x+4,y:s.y+EYE_HEIGHT,z:s.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);assert.equal(world.toggle(p).accepted,true);
    assert.equal(world.toggle({...p,id:'other'}).accepted,false);
    world.release(p);assert.equal(p.car,undefined);assert.equal(s.driver,'');
  }finally{physics.free();}
});
