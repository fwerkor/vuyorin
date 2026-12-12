import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BUILDINGS} from '../shared/city.js';
import regions from '../shared/regions.json' with {type:'json'};

test('every detailed district can replace its footprint proxy with complete meshes',()=>{
  const detailed=BUILDINGS.filter(b=>b.region>=0);
  assert.ok(detailed.length>2800);
  assert.deepEqual(new Set(detailed.map(b=>b.region)),new Set(regions.map(r=>r[0])));
  for(const [id] of regions){
    const data=gunzipSync(readFileSync(new URL('../client/public/royale/'+id+'.vyr',import.meta.url)));
    let i=0;
    while(i<data.length){
      const n=data.readUInt32LE(i),bytes=data.readUInt32LE(i+4);
      assert.ok(n>0&&n%3===0);
      i+=8+n*10;
      if(bytes)assert.equal(data.toString('ascii',i+8,i+12),'WEBP');
      i+=bytes+(bytes&1);
    }
    assert.equal(i,data.length);
  }
});
