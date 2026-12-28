import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime,EYE_HEIGHT} from '../shared/physics.js';
import {ExcavatorWorld,EXCAVATOR_ID,DUMP_SITE} from '../shared/excavator.js';
import {DEFAULT_APPEARANCE} from '../shared/appearance.js';
import type {ClientInput,PlayerState} from '../shared/protocol.js';

const input:ClientInput={type:'input',seq:1,forward:0,strafe:0,yaw:0,sprint:false,jump:false,interact:false};
test('excavator drives slowly, operates boom, loads and dumps shared stone',async()=>{
  const physics=await PhysicsRuntime.create(),world=new ExcavatorWorld(physics);
  try{
    const m=world.machine,p:PlayerState={id:'operator',name:'Operator',x:m.x+3,y:m.y+EYE_HEIGHT,z:m.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);assert.equal(world.toggle(p).accepted,true);
    const start=m.z;
    for(let i=0;i<30;i++)world.step({...input,forward:1},.05,p);
    assert.ok(m.z<start);assert.ok(Math.abs(m.speed)<=4.5);
    m.x=2118;m.z=-2974;m.yaw=0;m.speed=0;
    for(let i=0;i<120;i++)world.step({...input,jump:true,interact:true},.05,p);
    assert.equal(world.operate(p).accepted,true,'lowered boom can scoop the authored load');
    assert.equal(m.loaded,true);
    for(let i=0;i<70;i++)world.step({...input,interact:false},.05,p);
    m.x=DUMP_SITE.x;m.z=DUMP_SITE.z+6;m.boom=.25;
    assert.equal(world.operate(p).accepted,true,'dump site accepts the carried stone');
    assert.equal(m.loaded,false);assert.equal(world.stone.visible,false);
    for(let i=0;i<90;i++)world.step({...input,jump:true},.05,p);
    assert.equal(world.toggle(p).accepted,true);assert.equal(p.car,undefined);
  }finally{physics.free();}
});
test('excavator rejects a second operator and unsafe loading',async()=>{
  const physics=await PhysicsRuntime.create(),world=new ExcavatorWorld(physics);
  try{
    const m=world.machine,p={id:'operator',name:'Operator',x:m.x+3,y:m.y+EYE_HEIGHT,z:m.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
    physics.setActorPosition(p.id,p);assert.equal(world.toggle(p).accepted,true);
    assert.equal(world.toggle({...p,id:'other'}).accepted,false);
    assert.equal(world.operate(p).accepted,false,'raised arm cannot scoop without lowering');
    world.release(p);assert.equal(p.car,undefined);assert.equal(m.driver,'');
    assert.equal(EXCAVATOR_ID,13000);
  }finally{physics.free();}
});
