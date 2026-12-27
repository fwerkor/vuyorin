import assert from 'node:assert/strict';
import test from 'node:test';
import {CHUNK_SIZE,terrainHeight,WORLD_LIMIT} from '../shared/world.js';
import {ROUTES,SITES,LAKE,frontierHeight,frontierBiome,nearestRoute} from '../shared/frontier.js';
import {PhysicsRuntime,groundHeight,EYE_HEIGHT} from '../shared/physics.js';
import {authoredGround} from '../shared/landmarks.js';
import {fleet} from '../shared/drive.js';
import {withinWorld} from '../client/terrain-data.js';
import {ridgeX} from '../shared/atlas.js';

test('continental biomes and roads are deterministic, finite and connected',()=>{
  for(const route of ROUTES)for(const [x,z,y] of route.points){
    assert.ok(Number.isFinite(terrainHeight(x,z)));
    assert.ok(Math.abs(terrainHeight(x,z)-y)<.2,`${route.name} at ${x},${z}`);
    assert.equal(terrainHeight(x,z),terrainHeight(x,z));
  }
  for(const s of SITES){
    assert.ok(Number.isFinite(frontierHeight(s.x,s.z)));
    assert.ok(frontierBiome(s.x,s.z)!=='lake',`${s.name} must be on land`);
    assert.ok(Math.abs(terrainHeight(s.x,s.z)-s.y)<.2);
  }
  assert.equal(frontierHeight(LAKE.x,LAKE.z)<LAKE.y-5,true,'lake has a real recessed basin');
  assert.equal(withinWorld(-63,-63),true);
  assert.equal(withinWorld(64,0),false);
  assert.equal(WORLD_LIMIT/CHUNK_SIZE,64);
  let roadX=ridgeX(-1820),previous=terrainHeight(roadX,-1820);
  for(let z=-1822;z>=-2150;z-=2){
    roadX=z>=-1900?ridgeX(z):nearestRoute(roadX,z).x;
    const height=terrainHeight(roadX,z);
    assert.ok(Math.abs(previous-height)<4,`continuous graded pass at ${z}: ${previous}, ${height}`);
    previous=height;
  }
  for(const x of [-6144,-3000,0,3000,6144])for(const z of [-6144,-5000,-2500,0,6144])
    assert.ok(Number.isFinite(terrainHeight(x,z)));
});

test('observation deck and broad stairs share exact walkable support',async()=>{
  const s=SITES.find(s=>s.kind==='lookout')!;
  const base=terrainHeight(s.x,s.z);
  assert.equal(authoredGround(s.x,s.z,s.z+7),base+4.4);
  assert.ok(authoredGround(s.x,s.z,s.z+36)!>base);
  const physics=await PhysicsRuntime.create();
  try{
    const x=s.x,z=s.z+36;
    const p={x,z,y:groundHeight(x,z)+EYE_HEIGHT,vy:0,grounded:true,jumpHeld:false};
    for(let i=0;i<60;i++)physics.move('hiker',p,{type:'input',seq:i,forward:1,strafe:0,yaw:0,sprint:false,jump:false},.05);
    assert.ok(p.z<s.z+28,JSON.stringify(p));
    assert.ok(p.y-EYE_HEIGHT>base+3.5,`climbed deck: ${JSON.stringify(p)}`);
  }finally{physics.free();}
});

test('each frontier outpost has an actual physics-ready parked car',async()=>{
  const cars=fleet(),outposts=cars.slice(-5);
  assert.equal(outposts.length,5);
  for(const c of outposts){
    assert.ok(Number.isFinite(c.y));
    assert.ok(Math.abs(c.y-groundHeight(c.x,c.z))<.01);
  }
});
