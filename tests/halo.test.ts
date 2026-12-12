import {advanceCabin,cabinPose,requestCabin} from '../shared/elevator.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS } from '../shared/city.js';
import { HALO_LEVELS, HALO_LIFT, haloInterior, haloFloorIndex, haloLiftNearby,
  haloNextFloor, haloSupportHeight, isHalo } from '../shared/halo.js';
import { PhysicsRuntime, EYE_HEIGHT, groundHeight } from '../shared/physics.js';

const b=BUILDINGS.find(x=>isHalo(x))!;
const plan=haloInterior(b);
const move=(forward:number,strafe:number,interact=false,sprint=false)=>
  ({type:'input' as const,seq:1,yaw:0,forward,strafe,jump:false,interact,sprint});
const actor=(x:number,z:number,level=0)=>({
  x,z,y:HALO_LEVELS[level]+EYE_HEIGHT,vy:0,grounded:true,
  jumpHeld:false,interactHeld:false,lift:null as import('../shared/physics.js').LiftTravel|null
});

test('HALO interior is an authored multi-room destination, never a solid building',()=>{
  assert.equal(b.id,'0:-3');
  assert.ok(plan.length>175,'enough unique authored fittings');
  assert.equal(new Set(plan.map(p=>p.id)).size,plan.length);
  assert.ok(plan.some(p=>p.id==='ground-south-left'&&p.solid));
  assert.ok(plan.some(p=>p.id==='ground-south-right'&&p.solid));
  assert.ok(plan.some(p=>p.id==='cafe-counter'&&p.solid));
  assert.ok(plan.some(p=>p.id==='reception-counter'&&p.solid));
  assert.ok(plan.some(p=>p.id==='sky-sofa-7'&&p.solid));
  assert.ok(plan.some(p=>p.id==='observation-disk'&&p.solid));
  assert.ok(plan.every(p=>[p.x,p.y,p.z,p.w,p.h,p.d,p.yaw].every(Number.isFinite)));
  assert.ok(plan.every(p=>p.w>0&&p.h>0&&p.d>0));
  // The entrance must be a genuine corridor, not a hidden front-wall cuboid.
  for(const part of plan.filter(p=>p.solid)){
    const lowZ=part.z-part.d/2, highZ=part.z+part.d/2;
    const lowX=part.x-part.w/2, highX=part.x+part.w/2;
    if(lowZ<-122.12||highZ>-121.82)continue;
    if(lowX<=28.7&&highX>=27.3)
      assert.ok(part.y-part.h/2>HALO_LEVELS[0]+2,'nothing blocks walking-height entrance: '+part.id);
  }
});

test('level supports discriminate hollow atrium, mezzanine and observation floor',()=>{
  assert.equal(haloSupportHeight(28,-140,HALO_LEVELS[0]),null);
  assert.equal(haloSupportHeight(28,-140,HALO_LEVELS[1]),null,'atrium is open');
  assert.equal(haloSupportHeight(38,-147,HALO_LEVELS[1]),HALO_LEVELS[1]);
  assert.equal(haloSupportHeight(38,-147,HALO_LEVELS[2]),HALO_LEVELS[2]);
  assert.equal(haloSupportHeight(28,-140,HALO_LEVELS[2]),HALO_LEVELS[2]);
  assert.equal(haloFloorIndex(HALO_LEVELS[0]),0);
  assert.equal(haloFloorIndex(HALO_LEVELS[1]),1);
  assert.equal(haloFloorIndex(HALO_LEVELS[2]),2);
  assert.ok(haloLiftNearby(HALO_LIFT.x,HALO_LIFT.z,HALO_LEVELS[0]));
  assert.equal(haloNextFloor(HALO_LEVELS[2]),0);
});

test('open main entrance permits walking into furnished lobby; walls remain solid',async()=>{
  const physics=await PhysicsRuntime.create();
  const person=actor(28,-116.4);
  physics.updateScenery([person]);
  for(let n=0;n<44;n++)physics.move('entry',person,move(1,0),.05);
  assert.ok(person.z<-123.5,'must enter through the actual glass wall doorway: '+person.z);
  assert.ok(person.z>-142);
  const wall=actor(47.3,-140);
  for(let n=0;n<40;n++)physics.move('wall',wall,move(0,-1,true),.05);
  assert.ok(wall.x>45.9,'exterior glazing remains collidable: '+wall.x);
  physics.free();
});

test('shared lift requires boarding and waits for the door, two passengers reach the sky bar',async()=>{
  const physics=await PhysicsRuntime.create(),c=physics.cabin;
  const a=actor(38,-143),b=actor(37.35,-147.55);
  const feet=(p:typeof a)=>({...p,y:p.y-EYE_HEIGHT});
  const step=(n:number,forward=0)=>{
    for(let k=0;k<n;k++){
      advanceCabin(c,.05);
      physics.move('a',a,move(forward,0),.05);
      physics.move('b',b,move(0,0),.05);
    }
  };
  assert.equal(requestCabin(c,feet(a),2,[]),false);
  step(14,1);
  assert.ok(a.z< -146.35,'can walk through the open doors: '+a.z);
  assert.equal(requestCabin(c,feet(a),2,[feet(a),{x:38,y:HALO_LEVELS[0],z:-145.47}]),false);
  assert.equal(requestCabin(c,feet(a),2,[feet(a),feet(b)]),true);
  const pos=a.z;step(18,-1);
  assert.equal(a.z,pos);
  assert.equal(cabinPose(c).y,HALO_LEVELS[0]);
  step(55);assert.ok(cabinPose(c).door===0 && a.y>10 && a.y<60);
  assert.equal(a.y,b.y);
  step(240);
  assert.equal(c.from,2);assert.equal(cabinPose(c).door,1);
  assert.ok(Math.abs(a.y-EYE_HEIGHT-HALO_LEVELS[2])<.01);
  step(14,-1);assert.ok(a.z> -144,'passenger can exit at top: '+a.z);
  const ground=actor(38,-143);
  for(let i=0;i<30;i++)physics.move('ground',ground,move(1,0),.05);
  assert.ok(ground.z>=-145.45,'cannot enter an empty shaft');
  assert.ok(requestCabin(c,feet(ground),0,[feet(ground)]));
  assert.equal(requestCabin(c,feet(a),1,[]),false);
  step(300);assert.equal(c.from,0);
  physics.free();
});

test('remote floor selection is rejected',()=>{
  for(const p of [{x:0,z:0,y:HALO_LEVELS[0]},{x:38,z:-147,y:180}]){
    assert.equal(requestCabin({from:0,to:0,duration:0,elapsed:0},p,2,[]),false);
  }
});

test('lobby furniture, mezzanine railing and sky gallery are physical objects',async()=>{
  const physics=await PhysicsRuntime.create();
  const chair=actor(13,-139);
  physics.updateScenery([chair]);
  const x0=chair.x;
  for(let i=0;i<50;i++)physics.move('furniture',chair,move(0,1),.05);
  assert.ok(chair.x>x0,'can approach lounge from outside');
  assert.ok(chair.x<17.3,'cannot pass through the west sofa');
  const mezz=actor(39,-143,1);
  for(let i=0;i<20;i++)physics.move('mezz',mezz,move(0,0),.05);
  assert.ok(Math.abs(mezz.y-EYE_HEIGHT-HALO_LEVELS[1])<.06);
  const upper=actor(39,-143,2);
  for(let i=0;i<20;i++)physics.move('sky',upper,move(0,0),.05);
  assert.ok(Math.abs(upper.y-EYE_HEIGHT-HALO_LEVELS[2])<.06);
  physics.free();
});

test('the original harbor has a public route north to the open building',async()=>{
  const physics=await PhysicsRuntime.create();
  const person=actor(28,20.5);
  person.y=groundHeight(28,20.5)+EYE_HEIGHT;
  physics.updateScenery([person]);
  for(let i=0;i<35;i++)physics.move('harbor-egress',person,move(1,0),.05);
  assert.ok(person.z<18,'the north guardrail must not seal the public exit: '+person.z);
  physics.free();
});
