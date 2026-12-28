import assert from 'node:assert/strict';
import test from 'node:test';

test('shelter interaction can be imported before terrain initialization',async()=>{
  const shelter=await import('../shared/shelter.js');
  assert.equal(shelter.canRest(shelter.REST_POINT.x,shelter.REST_POINT.z),true);
  const world=await import('../shared/world.js');
  const landmarks=await import('../shared/landmarks.js');
  assert.equal(landmarks.authoredGround(shelter.lodge.x,shelter.lodge.z),world.terrainHeight(shelter.lodge.x,shelter.lodge.z)+.22);
});
