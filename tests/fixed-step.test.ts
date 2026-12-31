import assert from 'node:assert/strict';
import test from 'node:test';
import {catchupSteps,SIMULATION_STEP,shouldHoldPrediction} from '../shared/fixed-step.js';

test('prediction catches up in bounded steps without dropping accumulated time',()=>{
  assert.equal(catchupSteps(.25,0).steps,4);
  const tick=catchupSteps(.4,.03);
  assert.equal(tick.steps,4);
  assert.ok(Math.abs(tick.accumulator-.23)<1e-8);
  assert.equal(SIMULATION_STEP,.05);
});
test('long background pauses cannot create an unbounded teleport',()=>{
  const paused=catchupSteps(60,0);
  assert.equal(paused.steps,4);
  assert.ok(paused.accumulator<=2);
  assert.ok(catchupSteps(0,paused.accumulator).steps<=4);
  assert.equal(catchupSteps(NaN,0).steps,0);
});
test('vehicle transitions suspend pedestrian prediction until confirmed',()=>{
  assert.equal(shouldHoldPrediction(true),true);
  assert.equal(shouldHoldPrediction(false),false);
});
