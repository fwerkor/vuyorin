import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime,EYE_HEIGHT,groundHeight} from '../shared/physics.js';
import {AirplaneWorld,AIRPLANE_ID} from '../shared/airplane.js';
import {DEFAULT_APPEARANCE} from '../shared/appearance.js';
import type {ClientInput,PlayerState} from '../shared/protocol.js';

const input:ClientInput={type:'input',seq:1,forward:0,strafe:0,yaw:0,sprint:false,jump:false,interact:false};
function pilot(plane:{x:number;y:number;z:number}):PlayerState{
  return {id:'pilot',name:'Pilot',x:plane.x+3,y:plane.y+EYE_HEIGHT,z:plane.z,yaw:0,appearance:{...DEFAULT_APPEARANCE}};
}
test('fixed wing needs runway speed before liftoff, then turns and climbs',async()=>{
  const physics=await PhysicsRuntime.create(),world=new AirplaneWorld(physics);
  try{
    const a=world.plane,p=pilot(a);physics.setActorPosition(p.id,p);
    assert.equal(world.toggle(p).accepted,true);assert.equal(p.car,AIRPLANE_ID);
    const start={x:a.x,y:a.y,z:a.z};
    for(let i=0;i<120;i++)world.step({...input,forward:1},.05,p);
    assert.ok(a.speed>12,'runway acceleration reaches flying speed');
    assert.ok(a.y>start.y+.1,'fixed wing lifts off after gaining speed');
    assert.ok(Math.hypot(a.x-start.x,a.z-start.z)>4,'aircraft travels down the runway');
    const yaw=a.yaw;
    for(let i=0;i<40;i++)world.step({...input,forward:1,strafe:1},.05,p);
    assert.ok(Math.abs(a.yaw-yaw)>.01,'ailerons turn the aircraft');
    assert.equal(world.toggle(p).accepted,false,'cannot exit in flight');
  }finally{physics.free();}
});
test('fixed wing can land slowly and exit, with exclusive pilot',async()=>{
  const physics=await PhysicsRuntime.create(),world=new AirplaneWorld(physics);
  try{
    const a=world.plane,p=pilot(a);physics.setActorPosition(p.id,p);
    assert.equal(world.toggle(p).accepted,true);
    assert.equal(world.toggle({...p,id:'other'}).accepted,false);
    a.y=groundHeight(a.x,a.z)+.12;a.vy=-1;
    for(let i=0;i<20;i++)world.step({...input,interact:true},.05,p);
    assert.equal(a.landed,true);
    for(let i=0;i<40;i++)world.step({...input,jump:true},.05,p);
    assert.equal(world.toggle(p).accepted,true);assert.equal(p.car,undefined);
  }finally{physics.free();}
});
