import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime,EYE_HEIGHT,groundHeight} from '../shared/physics.js';
import {HelicopterWorld,HELICOPTER_ID} from '../shared/aircraft.js';
import {DEFAULT_APPEARANCE} from '../shared/appearance.js';
import type {ClientInput,PlayerState} from '../shared/protocol.js';

const input:ClientInput={type:'input',seq:1,forward:0,strafe:0,yaw:0,sprint:false,jump:false,interact:false};
test('helicopter lifts with collective, advances, turns and requires landing before exit',async()=>{
  const physics=await PhysicsRuntime.create(),world=new HelicopterWorld(physics);
  try{
    const a=world.aircraft;
    const p:PlayerState={id:'pilot',name:'Pilot',x:a.x+3,y:a.y+EYE_HEIGHT,z:a.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);
    assert.equal(world.toggle(p).accepted,true);assert.equal(p.car,HELICOPTER_ID);
    for(let i=0;i<65;i++)world.step({...input,jump:true},.05,p);
    assert.ok(a.y-groundHeight(a.x,a.z)>3,'collective lifts the aircraft above the pad');
    const start=a.y;
    for(let i=0;i<25;i++)world.step({...input,jump:true,forward:1,strafe:1},.05,p);
    assert.ok(Math.abs(a.yaw)>.01,'rudder changes heading');
    assert.ok(Math.hypot(a.x+462,a.z+2440)>.01,'forward flight moves the aircraft');
    assert.equal(world.toggle(p).accepted,false,'cannot jump out in flight');
    assert.equal(p.car,HELICOPTER_ID);
  }finally{physics.free();}
});
test('helicopter lands vertically on its pad before allowing exit',async()=>{
  const physics=await PhysicsRuntime.create(),world=new HelicopterWorld(physics);
  try{
    const a=world.aircraft;
    const p:PlayerState={id:'pilot',name:'Pilot',x:a.x+3,y:a.y+EYE_HEIGHT,z:a.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);assert.equal(world.toggle(p).accepted,true);
    for(let i=0;i<45;i++)world.step({...input,jump:true},.05,p);
    for(let i=0;i<170;i++)world.step({...input,interact:true},.05,p);
    assert.equal(a.landed,true,'aircraft actually touches down');
    assert.equal(world.toggle(p).accepted,true,'landed pilot can exit');
  }finally{physics.free();}
});
test('helicopter driver is exclusive and disconnect releases control',async()=>{
  const physics=await PhysicsRuntime.create(),world=new HelicopterWorld(physics);
  try{
    const a=world.aircraft,p={id:'pilot',name:'Pilot',x:a.x+3,y:a.y+EYE_HEIGHT,z:a.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    const other={...p,id:'other'};
    physics.setActorPosition(p.id,p);
    assert.equal(world.toggle(p).accepted,true);assert.equal(world.toggle(other).accepted,false);
    world.release(p);assert.equal(p.car,undefined);assert.equal(a.driver,'');
  }finally{physics.free();}
});
