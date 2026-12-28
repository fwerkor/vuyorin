import assert from 'node:assert/strict';
import test from 'node:test';
import {nearbyBoat} from '../shared/interactions.js';

test('boarding range and prompt share the same boat interaction predicate',()=>{
  const boat={x:-2052,y:57.9,z:-2380};
  assert.equal(nearbyBoat({x:-2045,y:60.2,z:-2380},boat),true);
  assert.equal(nearbyBoat({x:-2045,y:60.2,z:-2392},boat),false);
  assert.equal(nearbyBoat({x:-2052,y:boat.y+1.7,z:-2380},boat),false);
});
