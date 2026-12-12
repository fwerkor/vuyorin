import * as THREE from 'three';
import { BUILDINGS, CITY_GRID, buildingsForChunk, type Building } from '../shared/city';
import { CHUNK_SIZE, CITY_BASE, hash2 } from '../shared/world';
import { cityPropsForChunk } from '../shared/city-furniture';
import {architecture,paving} from './landmark-architecture';
import {avenue} from './avenue';
import {WEST,EAST,NORTH,SOUTH,park} from '../shared/atlas';

const cube = new THREE.BoxGeometry(1,1,1);
const surface = (color:string,roughness=.8,metalness=.05,emissive?:string) =>
  new THREE.MeshStandardMaterial({color,roughness,metalness,emissive:emissive||'#000000',
    emissiveIntensity:emissive ? .8 : 0});
const M = {
  road:paving(true), sidewalk:paving(false), grout:surface('#374147',.88),
  glass:surface('#2e4b60',.19,.68), lit:surface('#f4bc79',.25,.1,'#d89250'),
  blue:surface('#8cb5c3',.3,.34,'#214d69'), concrete:surface('#77818a',.8),
  brick:surface('#7b5045',.85), pale:surface('#afb0a5',.73), stone:surface('#4d565c',.79),
  metal:surface('#313d42',.39,.71), copper:surface('#b67a48',.36,.63),
  paint:surface('#e7ddbc',.9), yellow:surface('#d9ab5c',.9),
  garden:surface('#345844',.96), shrub:surface('#487253',.97),
  warm:surface('#fff0bd',.25,.1,'#ffe4a3')
};
type MatKey = keyof typeof M;
interface Instance {x:number;y:number;z:number;w:number;h:number;d:number;rotation?:number}
class BoxBatch {
  private specs = new Map<MatKey,Instance[]>();
  add(mat:MatKey,x:number,y:number,z:number,w:number,h:number,d:number,rotation=0){
    let list=this.specs.get(mat);if(!list){list=[];this.specs.set(mat,list);}
    list.push({x,y,z,w,h,d,rotation});
  }
  finish(group:THREE.Group){
    const dummy=new THREE.Object3D();
    for(const [key,list] of this.specs){
      if(!list.length)continue;
      const mesh=new THREE.InstancedMesh(cube,M[key],list.length);
      mesh.castShadow=key!=='glass'&&key!=='lit'&&key!=='blue'&&key!=='road'&&key!=='paint';
      mesh.receiveShadow=true;
      list.forEach((p,i)=>{
        dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.rotation||0,0);
        dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
}
function streets(batch:BoxBatch,cx:number,cz:number,lod:number){
  const x=cx*CHUNK_SIZE,z=cz*CHUNK_SIZE,half=CHUNK_SIZE/2;

  const x0=Math.max(WEST,x-half),x1=Math.min(EAST,x+half);
  const z0=Math.max(NORTH,z-half),z1=Math.min(SOUTH,z+half);
  if(x1<=x0||z1<=z0)return;
  batch.add('sidewalk',(x0+x1)/2,CITY_BASE+.025,(z0+z1)/2,x1-x0,.12,z1-z0);
  const vx=Math.ceil((x0-7)/CITY_GRID),ux=Math.floor((x1+7)/CITY_GRID);
  for(let n=vx;n<=ux;n++){
    const gx=n*CITY_GRID;
    const left=Math.max(x0,gx-6.8),right=Math.min(x1,gx+6.8);
    if(right>left)batch.add('road',(left+right)/2,CITY_BASE+.14,(z0+z1)/2,right-left,.08,z1-z0);
    if(lod===0 && gx>=x0&&gx<=x1){
      for(let k=Math.ceil(z0/13);k<Math.floor(z1/13);k++){
        const mz=k*13+3.2;
        if(mz+3<z0||mz-3>z1||Math.abs((mz/CITY_GRID)-Math.round(mz/CITY_GRID))<.25)continue;
        batch.add('paint',gx,CITY_BASE+.197,mz,.12,.008,3.2);
      }
    }
  }
  const vz=Math.ceil((z0-7)/CITY_GRID),uz=Math.floor((z1+7)/CITY_GRID);
  for(let n=vz;n<=uz;n++){
    const gz=n*CITY_GRID;
    const low=Math.max(z0,gz-6.8),high=Math.min(z1,gz+6.8);
    if(high>low)batch.add('road',(x0+x1)/2,CITY_BASE+.143,(low+high)/2,x1-x0,.08,high-low);
    if(lod===0 && gz>=z0&&gz<=z1){
      for(let k=Math.ceil(x0/13);k<Math.floor(x1/13);k++){
        const mx=k*13+3.3;
        if(mx+3>x1||mx-3<x0||Math.abs((mx/CITY_GRID)-Math.round(mx/CITY_GRID))<.25)continue;
        batch.add('paint',mx,CITY_BASE+.197,gz,3.3,.009,.12);
      }
    }
  }
  if(lod!==0)return;
  // Crosswalks and corner bollards at intersections.
  for(let ix=vx;ix<=ux;ix++)for(let iz=vz;iz<=uz;iz++){
    const rx=ix*CITY_GRID,rz=iz*CITY_GRID;
    if(rx<x0+8||rx>x1-8||rz<z0+8||rz>z1-8)continue;
    for(let j=-4;j<=4;j++) {
      batch.add('paint',rx+j*1.65,CITY_BASE+.197,rz+9,1,.01,3.1);
      batch.add('paint',rx+j*1.65,CITY_BASE+.197,rz-9,1,.01,3.1);
    }
    for(const dx of [-9,9])for(const dz of [-9,9]){
      batch.add('metal',rx+dx,CITY_BASE+.75,rz+dz,.15,1.35,.15);
      batch.add('warm',rx+dx,CITY_BASE+1.52,rz+dz,.23,.23,.23);
    }
  }
}
function furniture(batch:BoxBatch,cx:number,cz:number){
  for(const prop of cityPropsForChunk(cx,cz))
    batch.add(prop.mat,prop.x,prop.y,prop.z,prop.w,prop.h,prop.d);
}
export function makeCityChunk(cx:number,cz:number,lod:number):THREE.Group{
  const group=new THREE.Group();
  const batch=new BoxBatch();
  streets(batch,cx,cz,lod);
  const lots=buildingsForChunk(cx,cz);
  for(let i=-16;i<16;i++)for(let j=-15;j<0;j++){
    const x=i*56+28,z=j*56+28;
    if(Math.round(x/96)!==cx||Math.round(z/96)!==cz)continue;
    if(x===28&&z===-140)continue;
    batch.add(park(x,z)?'garden':'sidewalk',x,CITY_BASE+.145,z,42.36,.16,42.36);
    if(!lod){
      for(const sign of [-1,1]){
        batch.add('paint',x+sign*21.65,CITY_BASE+.194,z,.11,.01,34);
        batch.add('paint',x,CITY_BASE+.194,z+sign*21.65,34,.01,.11);
      }
    }
  }
  if(!lod)furniture(batch,cx,cz);
  batch.finish(group);
  architecture(group,lots,lod);
  avenue(group,cx,cz,lod);
  return group;
}
