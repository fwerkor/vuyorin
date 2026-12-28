import assert from 'node:assert/strict';
import test from 'node:test';
import {MIRROR_JETTY,jettyDeckHeight} from '../shared/frontier-data.js';
import {terrainHeight} from '../shared/world.js';
import {groundHeight} from '../shared/physics.js';

test('Mirror Lake jetty has a continuous supported ramp from the bank to the deck',()=>{
  const entry=MIRROR_JETTY.landZ+MIRROR_JETTY.rampLength;
  assert.ok(Math.abs(jettyDeckHeight(MIRROR_JETTY.x,entry)!-(terrainHeight(MIRROR_JETTY.x,entry)+.12))<1e-9);
  for(let i=0;i<=64;i++){
    const z=entry-i;
    const deck=jettyDeckHeight(MIRROR_JETTY.x,z)!;
    assert.ok(deck>=MIRROR_JETTY.y-.001,'ramp never sinks below its deck');
    assert.ok(Math.abs(groundHeight(MIRROR_JETTY.x,z)-Math.max(deck,terrainHeight(MIRROR_JETTY.x,z)+.12))<1e-8);
    if(i>0)assert.ok(Math.abs(deck-jettyDeckHeight(MIRROR_JETTY.x,z+1)!)<.25,'monotonic ramp below ten degrees');
  }
  assert.equal(jettyDeckHeight(MIRROR_JETTY.x,MIRROR_JETTY.tipZ),MIRROR_JETTY.y);
  assert.equal(jettyDeckHeight(MIRROR_JETTY.x-4.5,MIRROR_JETTY.tipZ),MIRROR_JETTY.y);
  assert.equal(jettyDeckHeight(MIRROR_JETTY.x-7,MIRROR_JETTY.tipZ),undefined);
});
