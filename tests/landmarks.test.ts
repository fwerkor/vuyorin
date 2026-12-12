import assert from 'node:assert/strict';
import test from 'node:test';
import {BUILDINGS} from '../shared/city.js';
import {design,oriented} from '../shared/architecture.js';

test('all building rings face outwards and every commissioned facade is available',()=>{
  const seen=new Set<number>();
  for(const b of BUILDINGS.slice(1)){
    seen.add(design(b));
    assert.ok(b.rings.length>0);
    for(const ring of b.rings){
      const p=oriented(ring);
      let a=0;
      for(const [i,[x,z]] of p.entries()){
        const [u,v]=p[(i+1)%p.length];
        a+=x*v-u*z;
      }
      assert.ok(a<0,b.id);
    }
  }
  assert.deepEqual([...seen].sort(),[0,1,2,3,4,5,6,7,8,9]);
});
