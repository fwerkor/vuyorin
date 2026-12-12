import test from 'node:test';
import assert from 'node:assert/strict';
import {Garage} from '../shared/drive.js';
import {PhysicsRuntime} from '../shared/physics.js';
import {DEFAULT_APPEARANCE} from '../shared/appearance.js';
import type {PlayerState} from '../shared/protocol.js';

test('one driver, braking, reverse, collision, exit and disconnect',async()=>{
  const ph=await PhysicsRuntime.create();
  try{
    const pool=new Garage(ph);
    const p:PlayerState={id:'guest',name:'guest',x:35,y:5.28,z:-63,yaw:0,appearance:DEFAULT_APPEARANCE};
    const other={...p,id:'passerby'};
    ph.setActorPosition(p.id,p);ph.world.step();
    assert.equal(pool.toggle(p),true);
    assert.equal(pool.toggle(other),false);
    const c=pool.cars[p.car!];
    const step=(forward:number,strafe=0,jump=false)=>{
      pool.step(p,{type:'input',seq:1,forward,strafe,jump,sprint:false,yaw:0},.05);ph.world.step();
    };
    for(let i=0;i<34;i++)step(1);
    assert.ok(p.x>41&&p.z> -56,JSON.stringify(c));
    assert.equal(pool.toggle(p),false);
    const before=c.yaw;
    step(1,-1);assert.ok(c.yaw>before);
    for(let i=0;i<62;i++)step(0,0,true);
    assert.equal(c.speed,0);
    step(-1);assert.ok(c.speed<0);
    step(0,0,true);
    assert.ok(pool.toggle(p));assert.equal(p.car,undefined);
    ph.world.step();assert.ok(pool.toggle(p));pool.release(p);assert.equal(c.driver,'');
    assert.ok(ph.carBlocked(c.id,28+23,-96,0));
  }finally{ph.free();}
});

test('valet lanes and the hotel unloading bay clear the car body',async()=>{
  const ph=await PhysicsRuntime.create();
  try{
    for(const x of [14.4,41.6])for(let z=-67;z>=-118;z-=.5)
      assert.ok(!ph.carBlocked(0,x,z,0),'lane at '+[x,z]);
    for(let x=14.4;x<=41.6;x+=.5)
      assert.ok(!ph.carBlocked(0,x,-118,Math.PI/2),'drop off at '+x);
  }finally{ph.free();}
});
