import assert from 'node:assert/strict';
import test from 'node:test';
import {catchupSteps,SIMULATION_STEP,shouldHoldPrediction} from '../shared/fixed-step.js';

test('prediction advances every real-time 50ms tick without losing time to a frame cap',()=>{
  assert.deepEqual(catchupSteps(.25,0),{steps:5,accumulator:0});
  const tick=catchupSteps(.4,.03);
  assert.equal(tick.steps,8);
  assert.ok(Math.abs(tick.accumulator-.03)<1e-8);
  assert.equal(SIMULATION_STEP,.05);
});
test('long background pauses cannot create an unbounded teleport',()=>{
  assert.equal(catchupSteps(60,0).steps,40);
  assert.equal(catchupSteps(NaN,0).steps,0);
});
test('vehicle transitions suspend pedestrian prediction until confirmed',()=>{
  assert.equal(shouldHoldPrediction(true),true);
  assert.equal(shouldHoldPrediction(false),false);
});
