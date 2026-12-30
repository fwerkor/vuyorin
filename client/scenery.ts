import * as THREE from 'three';
import type { ScenicTree, ScenicRock } from '../shared/city';
import {crown,leaves} from './foliage';
import {hash2} from '../shared/world';
import {frontierBiome} from '../shared/frontier';
function fir(){
  const positions:number[]=[],uv:number[]=[];
  for(let layer=0;layer<9;layer++)for(let j=0;j<8;j++){
    const angle=j*Math.PI/4+layer*2.399;
    const r=(2.6-layer*.232)*(.8+.27*hash2(j,layer));
    for(const i of [0,1,2,2,1,3]){
      const u=i%2,v=i>>1,t=r*(1.15-v*.94),b=(u-.5)*r*1.44;
      positions.push(Math.sin(angle)*t+Math.cos(angle)*b,-3.52+layer*.78+v*1.89,Math.cos(angle)*t-Math.sin(angle)*b);
      uv.push(u,v);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
const pine=fir();
const stem = new THREE.CylinderGeometry(.3,.42,4,7);
const broad=crown.clone().scale(2.65,2.51,2.65);
const rockGeo = new THREE.DodecahedronGeometry(1,0);
const barkMat=new THREE.MeshStandardMaterial({color:'#463f35',roughness:.98});
const leafMat=leaves.clone();leafMat.color.set('#477354');
const broadMat=leaves.clone();broadMat.color.set('#779546');
const stoneMat=new THREE.MeshStandardMaterial({color:'#67716b',roughness:.94,flatShading:true});
export function makeScenery(treesAll: ScenicTree[], rocksAll: ScenicRock[], lod:number,heightAt?: (x:number,z:number)=>number):THREE.Group{
  const group=new THREE.Group();
  if(lod===2)return group;
  const rate=lod===0?1:3;
  const trees=treesAll.filter((_,i)=>i%rate===0);
  const rocks=rocksAll.filter((_,i)=>i%rate===0);
  const conifers=trees.filter(t=>t.kind===0), broadleaves=trees.filter(t=>t.kind===1);
  const dummy=new THREE.Object3D();
  function addTrees(arr:typeof trees,canopy:THREE.BufferGeometry,mat:THREE.Material){
    if(!arr.length)return;
    const crowns=new THREE.InstancedMesh(canopy,mat,arr.length);
    const trunks=new THREE.InstancedMesh(stem,barkMat,arr.length);
    for(let i=0;i<arr.length;i++){
      const t=arr[i];
      dummy.rotation.set((hash2(t.x,4)-.5)*.09,t.scale*17,(hash2(t.z,5)-.5)*.08);
      const y=heightAt?.(t.x,t.z)??t.y;
      dummy.position.set(t.x,y+5.5*t.scale,t.z);
      const leafColor=new THREE.Color().setHSL(.20+hash2(t.z,t.x)*.055,.25+hash2(t.x,9)*.12,.52+hash2(t.z,9)*.22);
      dummy.scale.set(t.scale*(.83+hash2(t.x,t.z)*.3),t.scale*(.84+hash2(t.z,t.x)*.3),t.scale*(.87+hash2(t.x*2,t.z)*.24));dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);crowns.setColorAt(i,leafColor);
      dummy.position.set(t.x,y+2*t.scale,t.z);
      dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    }
    crowns.castShadow=lod===0;crowns.receiveShadow=true;trunks.castShadow=lod===0;
    crowns.computeBoundingSphere();trunks.computeBoundingSphere();
    group.add(crowns,trunks);
  }
  addTrees(conifers,pine,leafMat);addTrees(broadleaves,broad,broadMat);
  if(rocks.length){
    const canyon=rocks.some(r=>frontierBiome(r.x,r.z)==='canyon');
    const rockMaterial=canyon?new THREE.MeshStandardMaterial({color:'#917755',roughness:.96,flatShading:true}):stoneMat;
    const mesh=new THREE.InstancedMesh(rockGeo,rockMaterial,rocks.length);
    for(let i=0;i<rocks.length;i++){
      const r=rocks[i];dummy.position.set(r.x,(heightAt?.(r.x,r.z)??r.y)+.45*r.scale,r.z);
      dummy.rotation.set(r.spin*.2,r.spin,r.spin*.15);
      dummy.scale.set(r.scale*1.3,r.scale*.8,r.scale*1.1);
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.castShadow=lod===0;mesh.receiveShadow=true;mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
