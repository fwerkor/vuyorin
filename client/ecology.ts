import * as T from 'three';
import {CHUNK_SIZE,hash2,noise2,terrainHeight} from '../shared/world';
import {frontierBiome,nearestRoute,SITES} from '../shared/frontier';

function tuft(){
  const p:number[]=[];
  for(let i=0;i<7;i++){
    const a=i*2.399,h=.4+hash2(i,8)*.65,w=.09+hash2(i,2)*.06;
    const dx=Math.cos(a)*.16,dz=Math.sin(a)*.16;
    p.push(dx-w*Math.sin(a),0,dz+w*Math.cos(a),dx+w*Math.sin(a),0,dz-w*Math.cos(a),dx+Math.cos(a)*.3,h,dz+Math.sin(a)*.3);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;
}
const grassGeo=tuft();
const grassMat=new T.MeshLambertMaterial({side:T.DoubleSide});
const reedGeo=new T.CylinderGeometry(.035,.065,1.65,3).translate(0,.825,0);
const flowerGeo=new T.IcosahedronGeometry(.12,0);
const flowerMat=new T.MeshLambertMaterial();
const litterGeo=new T.CircleGeometry(1,7).rotateX(-Math.PI/2);
const litterMat=new T.MeshLambertMaterial({side:T.DoubleSide});
export function ecologyChunk(cx:number,cz:number,lod:number,heightAt?: (x:number,z:number)=>number):T.Group{
  const group=new T.Group();if(lod===2)return group;
  const d=new T.Object3D(),grass:T.Matrix4[]=[],colors:T.Color[]=[],reeds:T.Matrix4[]=[],flowers:T.Matrix4[]=[],petals:T.Color[]=[],litter:T.Matrix4[]=[],litterColors:T.Color[]=[];
  const count=lod===0?1250:270;
  for(let i=0;i<count;i++){
    const x=cx*CHUNK_SIZE+(hash2(cx*113+i*7,cz*31+i*17)-.5)*CHUNK_SIZE;
    const z=cz*CHUNK_SIZE+(hash2(cx*41+i*13,cz*71+i*19)-.5)*CHUNK_SIZE;
    if(z> -1930||nearestRoute(x,z).distance<nearestRoute(x,z).width*.5+1.7)continue;
    if(SITES.some(s=>Math.hypot(x-s.x,z-s.z)<s.radius*.5&&s.kind!=='wetland'))continue;
    const biome=frontierBiome(x,z);
    if(biome==='lake'||biome==='road'||biome==='snow'||noise2(x/16,z/16)<.22)continue;
    const y=(heightAt?.(x,z)??terrainHeight(x,z))-.025,r=hash2(x,z);
    d.position.set(x,y-.035,z);d.rotation.set(0,r*Math.PI*2,0);
    if(biome==='wetland'){
      d.scale.set(.7+r*.5,.65+r*.75,.7+r*.5);d.updateMatrix();reeds.push(d.matrix.clone());
    }else{
      const s=.42+r*.68;d.scale.set(s,s*(biome==='canyon'?.5:1),s);d.updateMatrix();grass.push(d.matrix.clone());
      const color=biome==='canyon'?new T.Color('#80744f'):biome==='forest'?new T.Color().setHSL(.23+r*.035,.30+r*.12,.18+r*.065):new T.Color().setHSL(.20+r*.045,.26+r*.13,.24+r*.085);colors.push(color);
      if(lod===0&&biome==='forest'&&noise2(x/9,z/9)>.42){
        d.position.set(x,y+.012,z);d.rotation.set(0,r*6.28,0);d.scale.set(.35+r*.75,1,.22+r*.55);d.updateMatrix();litter.push(d.matrix.clone());
        litterColors.push(new T.Color().setHSL(.075+r*.03,.24,.16+r*.09));
      }
      if(lod===0&&(biome==='meadow'||biome==='alpine')&&r>.92){
        d.position.y+=.55;d.scale.setScalar(.7+r);d.updateMatrix();flowers.push(d.matrix.clone());
        petals.push(new T.Color(['#ddd4a1','#b7c6e4','#b495bf','#e4bfa0'][Math.floor(r*4)%4]));
      }
    }
  }
  if(grass.length){
    const mesh=new T.InstancedMesh(grassGeo,grassMat,grass.length);
    grass.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,colors[i]);});mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  if(reeds.length){
    const mesh=new T.InstancedMesh(reedGeo,new T.MeshLambertMaterial({color:'#778044'}),reeds.length);
    reeds.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();group.add(mesh);
  }
  if(litter.length){
    const mesh=new T.InstancedMesh(litterGeo,litterMat,litter.length);
    litter.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,litterColors[i]);});mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  if(flowers.length){
    const mesh=new T.InstancedMesh(flowerGeo,flowerMat,flowers.length);
    flowers.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,petals[i]);});mesh.computeBoundingSphere();group.add(mesh);
  }
  return group;
}
