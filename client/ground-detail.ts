import * as T from 'three';
import {CHUNK_SIZE,hash2,noise2,terrainHeight} from '../shared/world';
import {LAKE,nearestRoute,SITES,MIRROR_JETTY,jettyDeckHeight} from '../shared/frontier';

const box=new T.BoxGeometry();
const stone=new T.IcosahedronGeometry(1,1);
const dampStone=new T.MeshStandardMaterial({color:'#a3a38b',roughness:.74,flatShading:true});
const gravel=new T.MeshStandardMaterial({color:'#89775e',roughness:.95,flatShading:true});
const soil=new T.MeshStandardMaterial({color:'#61503d',roughness:.97});
const timber=new T.MeshStandardMaterial({color:'#6e533b',roughness:.88});
const metal=new T.MeshStandardMaterial({color:'#52605e',roughness:.51,metalness:.65});
const warning=new T.MeshStandardMaterial({color:'#b86232',roughness:.76});
const trackMat=new T.MeshStandardMaterial({color:'#4f483b',roughness:.98});

/** Real-scale, spatially owned surface details. Each chunk emits only its own
 * instances; no repeated geometry across neighbouring LODs. */
export function groundDetailChunk(cx:number,cz:number,lod:number,heightAt:(x:number,z:number)=>number):T.Group{
  const group=new T.Group();if(lod===2)return group;
  const dummy=new T.Object3D();
  const pebbles:T.Matrix4[]=[],pebbleColors:T.Color[]=[],scree:T.Matrix4[]=[],ruts:T.Matrix4[]=[];
  const posts:T.Matrix4[]=[],beams:T.Matrix4[]=[],cones:T.Matrix4[]=[];
  const cleats:T.Matrix4[]=[],dockRails:T.Matrix4[]=[],fenders:T.Matrix4[]=[];
  const centerX=cx*CHUNK_SIZE,centerZ=cz*CHUNK_SIZE;
  const put=(list:T.Matrix4[],x:number,y:number,z:number,w:number,h:number,d:number,yaw=0)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(w,h,d);dummy.updateMatrix();list.push(dummy.matrix.clone());
  };
  // Mineral staining and strand debris follow the lake's actual ellipse, not a
  // random scatter over the basin. Larger stones sit above the wet band.
  if(Math.abs(centerX-LAKE.x)<LAKE.rx+CHUNK_SIZE&&Math.abs(centerZ-LAKE.z)<LAKE.rz+CHUNK_SIZE){
    const samples=lod===0?55:18;
    for(let i=0;i<samples;i++){
      const a=hash2(cx*37+i,cz*47)*Math.PI*2,r=.965+hash2(i,cx-cz)*.17;
      const x=LAKE.x+Math.cos(a)*LAKE.rx*r,z=LAKE.z+Math.sin(a)*LAKE.rz*r;
      if(Math.round(x/CHUNK_SIZE)!==cx||Math.round(z/CHUNK_SIZE)!==cz)continue;
      const y=heightAt(x,z),scale=.12+hash2(x,z)*.47;
      dummy.position.set(x,y+scale*.28,z);dummy.rotation.set(hash2(i,2),a,hash2(i,3)*.3);
      dummy.scale.set(scale*(1.4+hash2(i,4)),scale*.58,scale*(.85+hash2(i,5)));dummy.updateMatrix();
      pebbles.push(dummy.matrix.clone());pebbleColors.push(new T.Color(r<1.02?'#777765':r<1.075?'#9a9277':'#b0a080'));
    }
  }
  // Shoulder gravel follows the actual route corridor and rendered terrain.
  const step=lod===0?3.5:8;
  for(let ix=-CHUNK_SIZE*.5+2;ix<CHUNK_SIZE*.5;ix+=step)for(let iz=-CHUNK_SIZE*.5+2;iz<CHUNK_SIZE*.5;iz+=step){
    const x=centerX+ix,z=centerZ+iz,r=nearestRoute(x,z);
    if(r.distance>r.width*.5+3.8||r.distance<r.width*.5+1.4)continue;
    const y=heightAt(x,z),s=.14+hash2(x,z)*.28;
    dummy.position.set(x,y+s*.3,z);dummy.rotation.set(hash2(ix,iz),hash2(ix,iz)*6,.1);
    dummy.scale.set(s*1.6,s*.65,s);dummy.updateMatrix();scree.push(dummy.matrix.clone());
  }
  // A used, readable construction area: wheel ruts, small spoil heaps, cones,
  // a protected pedestrian path and retaining timbers beside the work face.
  const workX=2118,workZ=-2974;
  if(lod<2&&Math.abs(centerX-workX)<110&&Math.abs(centerZ-workZ)<110){
    for(let z=workZ+6;z>workZ-19;z-=1.4){
      for(const side of [-1,1]){
        const x=workX+side*.98,y=heightAt(x,z);
        put(ruts,x,y+.035,z,.30,.025,1.0,.025);
      }
    }
    for(let i=0;i<22;i++){
      const x=workX+5+(hash2(i,8)-.5)*8,z=workZ+4+(hash2(i,11)-.5)*7;
      if(nearestRoute(x,z).distance<8)continue;
      const y=heightAt(x,z),s=.3+hash2(i,3)*.8;
      dummy.position.set(x,y+s*.30,z);dummy.rotation.set(.2,hash2(i,4)*6,.13);
      dummy.scale.set(s*1.45,s*.7,s);dummy.updateMatrix();scree.push(dummy.matrix.clone());
    }
    for(let z=workZ+8;z>=workZ-18;z-=5.2){
      const x=workX-5.8,y=heightAt(x,z);
      put(cones,x,y+.34,z,.30,.68,.30);
      put(posts,x,y+.06,z,.46,.12,.46);
    }
    for(let i=0;i<5;i++){
      const z=workZ+6-i*5.2,x=workX-5.8,y=heightAt(x,z);
      put(beams,x,y+.72,z,.08,.10,5.0);
    }
    for(let i=0;i<4;i++){
      const x=workX+7.0,z=workZ-3-i*3.2,y=heightAt(x,z);
      put(beams,x,y+.30,z,.23,.60,3.3);
    }
  }
  // Mooring fittings, side fenders and a short gangway handrail belong to the
  // same physical timber deck. No extra collision blockers on the walkway.
  if(lod<2&&Math.abs(centerX-MIRROR_JETTY.x)<CHUNK_SIZE&&Math.abs(centerZ-MIRROR_JETTY.z)<CHUNK_SIZE*1.6){
    for(const side of [-1,1]){
      const x=MIRROR_JETTY.x+side*2.42,z=MIRROR_JETTY.tipZ;
      const y=jettyDeckHeight(x,z)!;
      put(cleats,x,y+.16,z,.18,.32,.18);
      put(cleats,x,y+.32,z,.62,.10,.15);
      put(fenders,x+side*.24,y-.47,z-1.8,.26,.86,.32);
      put(fenders,x+side*.24,y-.47,z+1.8,.26,.86,.32);
    }
    const railZ=MIRROR_JETTY.tipZ-6.38,railX=MIRROR_JETTY.x-13.0;
    const railY=jettyDeckHeight(railX,railZ)!;
    for(let i=0;i<5;i++)put(dockRails,MIRROR_JETTY.x-7.0-i*3.0,railY+.57,railZ,.09,1.14,.09);
    put(dockRails,railX,railY+1.14,railZ,12.1,.085,.09);
    // The gangway stays open; no decorative line crosses its walking surface.
  }
  // Trail markers are sparse, placed at actual route edges and kept off the
  // carriageway and building footprints.
  if(lod===0){
    for(const s of SITES){
      if(s.kind!=='lodge'&&s.kind!=='lookout')continue;
      const r=nearestRoute(s.x,s.z),yaw=r.angle;
      for(const side of [-1,1]){
        const x=r.x+Math.cos(yaw)*side*(r.width*.5+2.4),z=r.z-Math.sin(yaw)*side*(r.width*.5+2.4);
        if(Math.round(x/CHUNK_SIZE)!==cx||Math.round(z/CHUNK_SIZE)!==cz)continue;
        const y=heightAt(x,z);put(posts,x,y+.70,z,.13,1.40,.13);
        put(beams,x,y+1.35,z,.48,.28,.08,yaw);
      }
    }
  }
  const addInstances=(geometry:T.BufferGeometry,material:T.Material,matrices:T.Matrix4[],shadows=true)=>{
    if(!matrices.length)return;
    const mesh=new T.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=shadows;mesh.receiveShadow=true;
    mesh.computeBoundingSphere();group.add(mesh);return mesh;
  };
  if(pebbles.length){
    const mesh=new T.InstancedMesh(stone,dampStone,pebbles.length);
    pebbles.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,pebbleColors[i]);});mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  addInstances(stone,gravel,scree);
  addInstances(box,trackMat,ruts,false);
  addInstances(box,metal,posts);
  addInstances(box,timber,beams);
  addInstances(box,metal,cleats);
  addInstances(box,timber,dockRails);
  addInstances(box,soil,fenders);
  const coneMesh=addInstances(new T.ConeGeometry(.5,1,8),warning,cones);
  if(coneMesh)coneMesh.castShadow=true;
  return group;
}
