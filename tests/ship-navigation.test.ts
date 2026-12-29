import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime} from '../shared/physics.js';
import {ShipWorld,SHIP_GANGWAY} from '../shared/ship.js';
import {groundHeight} from '../shared/physics.js';

test('exploration ship can leave its side gangway without crossing the central jetty',async()=>{
  const physics=await PhysicsRuntime.create();
  try{
    assert.equal(groundHeight(SHIP_GANGWAY.x,SHIP_GANGWAY.z),58.5);
    const world=new ShipWorld(physics);
    const before={x:world.ship.x,z:world.ship.z};
    for(let i=0;i<100;i++)world.advance({type:'input',seq:i,forward:1,strafe:0,yaw:0,sprint:false,jump:false,interact:false},.05);
    assert.ok(Math.hypot(world.ship.x-before.x,world.ship.z-before.z)>1,'ship advances out of the berth');
  }finally{physics.free();}
});
