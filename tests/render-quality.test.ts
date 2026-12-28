import assert from 'node:assert/strict';
import test from 'node:test';
import {ShaderMaterial,MeshBasicMaterial,MeshStandardMaterial} from 'three';
import {preserveQualityMaterial} from '../shared/render-quality.js';

test('low quality preserves water shaders and basic instrument materials',()=>{
  assert.equal(preserveQualityMaterial(new ShaderMaterial()),true);
  assert.equal(preserveQualityMaterial(new MeshBasicMaterial()),true);
  assert.equal(preserveQualityMaterial(new MeshStandardMaterial()),false);
});
