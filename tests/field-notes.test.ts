import assert from 'node:assert/strict';
import test from 'node:test';
import {trailheadDistance} from '../shared/field-notes.js';
import {SITES} from '../shared/frontier-data.js';

test('field journal interaction belongs to the physical lodge map table',()=>{
  const lodge=SITES.find(s=>s.kind==='lodge')!;
  assert.equal(trailheadDistance(lodge.x+18,lodge.z+8),0);
  assert.ok(trailheadDistance(lodge.x+18,lodge.z+11)<7);
  assert.ok(trailheadDistance(lodge.x+50,lodge.z)>7);
});
