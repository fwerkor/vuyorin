import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Merge immutable meshes without changing vertices, materials, shadows or placement.
 * Moving actors, animated props and the lift stay in their original hierarchy.
 * Geometry is transformed once on load, instead of submitting hundreds of meshes
 * every frame and again for every shadow/reflection pass.
 */
export function batchStaticMeshes(root:T.Object3D,exclude:Set<T.Object3D>=new Set()):void{
  root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert();
  const transform=new T.Matrix4();
  const batches=new Map<string,{material:T.Material;castShadow:boolean;receiveShadow:boolean;parts:T.Mesh[]}>();
  const materialCache=new Map<string,T.Material>();
  const visit=(node:T.Object3D)=>{
    if(exclude.has(node))return;
    if(node instanceof T.Mesh&&!(node instanceof T.InstancedMesh)&&!(node instanceof T.SkinnedMesh)){
      let material=node.material;
      if(Array.isArray(material)||!node.geometry.attributes.position)return;
      const source=material as T.MeshStandardMaterial;
      const signature=[source.type,source.color?.getHexString(),source.roughness,source.metalness,source.map?.uuid,source.transparent,source.opacity,source.side,source.vertexColors,source.emissive?.getHexString()].join('|');
      const cached=materialCache.get(signature);
      if(cached&&cached!==material){node.material=cached;material=cached;}
      else materialCache.set(signature,material);
      const attributes=Object.keys(node.geometry.attributes).sort().join(',');
      const key=[material.uuid,node.castShadow,node.receiveShadow,attributes].join('|');
      let batch=batches.get(key);
      if(!batch){batch={material,castShadow:node.castShadow,receiveShadow:node.receiveShadow,parts:[]};batches.set(key,batch);}
      batch.parts.push(node);
    }
    for(const child of node.children)visit(child);
  };
  visit(root);
  for(const batch of batches.values()){
    if(batch.parts.length<2)continue;
    const geometries:T.BufferGeometry[]=[];
    for(const mesh of batch.parts){
      const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      geometry.applyMatrix4(transform.copy(inverse).multiply(mesh.matrixWorld));
      geometries.push(geometry);
    }
    const geometry=mergeGeometries(geometries,false);
    for(const part of geometries)part.dispose();
    if(!geometry)continue;
    const merged=new T.Mesh(geometry,batch.material);
    merged.name='static-merged';
    merged.castShadow=batch.castShadow;merged.receiveShadow=batch.receiveShadow;
    for(const mesh of batch.parts){
      if(mesh.userData.ownedGeometry)mesh.geometry.dispose();
      if(mesh.userData.ownedMaterial)(mesh.material as T.Material).dispose();
      mesh.removeFromParent();
    }
    root.add(merged);
  }
}
