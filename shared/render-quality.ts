import type * as THREE from 'three';
/** Lightweight materials preserve intentional world-space shaders and UI-like surfaces. */
export function preserveQualityMaterial(material:THREE.Material):boolean{
  return material.type==='ShaderMaterial'||material.type==='MeshBasicMaterial';
}
