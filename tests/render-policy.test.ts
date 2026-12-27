import assert from 'node:assert/strict';
import test from 'node:test';
import {shouldRenderFrame,coastalArchitectureVisible} from '../client/render-policy.js';

test('menu renders a single static preview and play is never starved by menu cadence',()=>{
  assert.equal(shouldRenderFrame('menu',0,100,true,false),false);
  assert.equal(shouldRenderFrame('menu',0,100,true,true),true);
  assert.equal(shouldRenderFrame('menu',100,1500,true,false),false);
  assert.equal(shouldRenderFrame('map',0,1000,false),false);
  assert.equal(shouldRenderFrame('hidden',0,1000,false),false);
  assert.equal(shouldRenderFrame('play',0,40,true),false);
  assert.equal(shouldRenderFrame('play',0,100,true),true);
  assert.equal(shouldRenderFrame('play',0,17,false),true);
});

test('coastal geometry is resident only in its authored region',()=>{
  assert.equal(coastalArchitectureVisible(28,-67,false),true);
  assert.equal(coastalArchitectureVisible(-510,-2440,true),false);
  assert.equal(coastalArchitectureVisible(3500,-500,false),false);
  assert.equal(coastalArchitectureVisible(0,-2300,false),false);
});
