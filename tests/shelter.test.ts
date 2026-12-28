import assert from 'node:assert/strict';
import test from 'node:test';
import {PhysicsRuntime,groundHeight,EYE_HEIGHT} from '../shared/physics.js';
import {lodge,canRest,REST_POINT,shelterFloor} from '../shared/shelter.js';
import type {ClientInput} from '../shared/protocol.js';

const walk=(seq:number,strafe=0):ClientInput=>({type:'input',seq,forward:1,strafe,yaw:0,sprint:false,jump:false});
test('lodge doorway admits a player while exterior walls and furniture remain solid',async()=>{
  const physics=await PhysicsRuntime.create();
  try{
    const p={x:lodge.x,z:lodge.z+14,y:groundHeight(lodge.x,lodge.z+14)+EYE_HEIGHT,vy:0,grounded:true,jumpHeld:false};
    for(let i=0;i<70;i++)physics.move('guest',p,walk(i),.05);
    assert.ok(p.z<lodge.z+4,`walk through real doorway: ${JSON.stringify(p)}`);
    assert.ok(Math.abs(p.y-EYE_HEIGHT-shelterFloor(lodge.y))<.2);
    const wall={x:lodge.x+10,z:lodge.z,y:groundHeight(lodge.x+10,lodge.z)+EYE_HEIGHT,vy:0,grounded:true,jumpHeld:false};
    for(let i=0;i<50;i++)physics.move('wall',wall,walk(i,1),.05);
    assert.ok(wall.x<lodge.x+12.8,'side wall stays solid');
    assert.equal(canRest(REST_POINT.x,REST_POINT.z),true);
    assert.equal(canRest(lodge.x,lodge.z+30),false);
  }finally{physics.free();}
});
