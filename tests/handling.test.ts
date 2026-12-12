import test from 'node:test';
import assert from 'node:assert/strict';
import {blendHeading,recenter,integrateCar} from '../shared/handling.js';
import {fleet} from '../shared/drive.js';
import {validInput} from '../server/world.js';
import {wrapAngle} from '../shared/world.js';

const straight={type:'input' as const,seq:1,forward:1,strafe:0,sprint:false,jump:false,yaw:0};
test('driver heading survives repeated turns in either direction and mouse look',()=>{
  for(const dir of [-1,1]){
    let view=0;
    for(let i=0;i<6000;i++){
      const next=blendHeading(view,wrapAngle(dir*i*.071),.23);
      assert.ok(Math.abs(wrapAngle(next-view))<.08);
      assert.ok(Math.abs(next)<=Math.PI);
      assert.ok(validInput({...straight,yaw:wrapAngle(next+dir*2.64)}));
      view=next;
    }
  }
});
test('driver looks freely until moving and idle, then returns at any fps',()=>{
  assert.equal(recenter(1,0,9,.1),1);
  assert.equal(recenter(1,10,.5,.1),1);
  const result=[30,60,120].map(hz=>{
    let x=-1.9;
    for(let i=0;i<2*hz;i++)x=recenter(x,-8,3,1/hz);
    return x;
  });
  assert.ok(result[0]<0&&result[0]>-.1);
  assert.ok(Math.abs(result[0]-result[2])<1e-6);
});
test('service braking preserves substantially more rear grip than the handbrake',()=>{
  const normal={...fleet()[0],speed:15},park={...normal};
  for(let i=0;i<60;i++){
    integrateCar(normal,{...straight,forward:-1,strafe:1},.01);
    integrateCar(park,{...straight,forward:0,strafe:1,jump:true},.01);
  }
  assert.ok(normal.speed<park.speed);
  assert.ok(Math.abs(park.lateral)>Math.abs(normal.lateral)+.5);
  assert.ok(Math.abs(park.turn)>Math.abs(normal.turn));
  for(let i=0;i<500;i++)integrateCar(park,{...straight,jump:true},.01);
  assert.equal(park.speed,0);
});
