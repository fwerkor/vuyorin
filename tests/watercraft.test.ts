import assert from 'node:assert/strict';
import test from 'node:test';
import {BoatWorld,BOAT_ID,canBoatFloat,waterLevel} from '../shared/watercraft.js';
import {PhysicsRuntime,groundHeight} from '../shared/physics.js';
import {LAKE} from '../shared/frontier-data.js';
import {DEFAULT_APPEARANCE} from '../shared/appearance.js';
import {authoredGround} from '../shared/landmarks.js';
import type {ClientInput,PlayerState} from '../shared/protocol.js';

const input:ClientInput={type:'input',seq:1,forward:1,strafe:0,yaw:0,sprint:false,jump:false};
const player=():PlayerState=>({id:'sailor',name:'Sailor',x:-2045,y:60.2,z:-2379,yaw:0,appearance:{...DEFAULT_APPEARANCE}});
test('boat has a real displacement lake, advances, turns and cannot sail over land',async()=>{
  assert.equal(waterLevel(LAKE.x,LAKE.z),LAKE.y);
  assert.equal(canBoatFloat(LAKE.x,LAKE.z),true);
  const physics=await PhysicsRuntime.create();
  try{
    const sim=new BoatWorld(physics),p=player();
    assert.equal(sim.toggle(p).accepted,true);assert.equal(p.car,BOAT_ID);
    const start={x:p.x,z:p.z};
    for(let i=0;i<140;i++)sim.step(input,.05,p);
    assert.ok(Math.hypot(p.x-start.x,p.z-start.z)>10,'boat advances under propulsion');
    assert.ok(canBoatFloat(p.x,p.z),'boat remains afloat');
    const before=p.yaw;
    for(let i=0;i<50;i++)sim.step({...input,strafe:1},.05,p);
    assert.ok(Math.abs(p.yaw-before)>.05,'rudder turns the hull');
    sim.step({...input,forward:0,jump:true},.05,p);
    assert.equal(sim.toggle(p).accepted,false,'deep water exit is refused');
    p.x=-2045;p.z=-2382;sim.boat.x=p.x;sim.boat.z=p.z;sim.boat.speed=0;
    assert.equal(sim.toggle(p).accepted,true,'dock permits disembarking');
    assert.equal(p.car,undefined);
  }finally{physics.free();}
});
test('northern jetty supports the player at the boat, with one exclusive driver',async()=>{
  const physics=await PhysicsRuntime.create();
  try{
    assert.equal(groundHeight(-2045,-2379),58.5);
    assert.ok(Math.abs(authoredGround(-2045,-2384)!-58.5)<.001);
    const sim=new BoatWorld(physics),first=player(),other={...player(),id:'other'};
    assert.equal(sim.toggle(first).accepted,true);
    assert.equal(sim.toggle(other).accepted,false);
    sim.release(first);assert.equal(first.car,undefined);
    assert.equal(sim.toggle(other).accepted,true);
  }finally{physics.free();}
});
