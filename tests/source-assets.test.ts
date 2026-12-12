import {readdirSync,readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
function check(dir:string){
  for(const name of readdirSync(dir)){
    const path=dir+'/'+name;
    if(statSync(path).isDirectory()){check(path);continue;}
    assert.match(path,/\.(ts|css|html|json)$/);
    assert.doesNotMatch(readFileSync(path,'utf8'),/data:(image|audio)\/|TextureLoader|HDRLoader|\.glb\b|\.bin\b/);
  }
}
test('client, public assets and shared world are text sources',()=>{
  check('client');check('shared');
});
