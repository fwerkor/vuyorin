import * as T from 'three';
import {fixturesAt,streetY} from '../shared/boulevard';
import {hash2,CHUNK_SIZE,CITY_BASE} from '../shared/world';
import {ridgeX,ridgeY,NORTH} from '../shared/atlas';

const base=new T.MeshStandardMaterial({roughness:.71});
const leaf=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.95});
const box=new T.BoxGeometry(),trunk=new T.CylinderGeometry(.14,.24,1,9);
const wheel=new T.CylinderGeometry(.35,.35,.2,14).rotateZ(Math.PI/2);
import {crown,leaves} from './foliage';
function plume(){
  const xyz:number[]=[];
  for(let j=0;j<16;j++){
    const a=j*2.4,len=2.7+hash2(j,12)*1.9,up=.8+hash2(17,j)*3;
    function v(t:number,w:number,sag=0){
      const d=t*len;
      xyz.push(d*Math.cos(a)-w*Math.sin(a),t*up-3*t*t-sag,d*Math.sin(a)+w*Math.cos(a));
    }
    for(let i=0;i<17;i++){
      const t=i/17,q=(i+1)/17,w=.43*Math.sin(Math.PI*q)**.6;
      for(const side of [-1,1]){
        v(t,0);v(q,0);v(q+.024,w*side,.18);
        v(t,0);v(q+.024,w*side,.18);v(t+.05,w*side,.14);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeVertexNormals();return g;
}
const fronds=plume();
const colors=['#c44530','#eed8ac','#157687','#f7b027','#515a65','#e7e9ee','#234b6d'];
export function avenue(group:T.Group,cx:number,cz:number,lod:number){
  if(lod===2)return;
  const dummy=new T.Object3D();
  const batches=new Map<T.BufferGeometry,{m:T.Matrix4,c:T.Color}[]>();
  let pivot={x:0,z:0,yaw:0};
  function put(g:T.BufferGeometry,color:string,x:number,y:number,z:number,w=1,h=1,d=1,yaw=0){
    const dx=x-pivot.x,dz=z-pivot.z,c=Math.cos(pivot.yaw),s=Math.sin(pivot.yaw);
    dummy.position.set(pivot.x+c*dx+s*dz,y+streetY,pivot.z-s*dx+c*dz);dummy.rotation.set(0,yaw+pivot.yaw,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
    if(!batches.has(g))batches.set(g,[]);
    batches.get(g)!.push({m:dummy.matrix.clone(),c:new T.Color(color)});
  }
  for(const f of fixturesAt(cx,cz)){
    pivot=f;
    const {x,z,h,r,kind}=f;
    if(kind==='auto'){
      const color=colors[Math.floor(r*colors.length)];
      put(box,color,x,.65,z,1.86,.74,4.46);
      put(box,'#254154',x,1.21,z+.09,1.64,.51,2.48);
      put(box,color,x,1.48,z+.09,1.6,.09,2.34);
      if(lod)continue;
      put(box,'#24313b',x,.48,z,1.88,.16,4.54);
      for(const side of [-1,1]){
        put(box,color,x+side*.82,1.17,z,.06,.65,.12);
        put(box,color,x+side*.93,1.12,z-.93,.23,.13,.17);
        put(box,'#d73524',x+side*.63,.79,z+2.24,.49,.16,.05);
        put(box,'#f4f6d7',x+side*.63,.79,z-2.24,.49,.18,.05);
        for(const k of [-1.44,1.44]){
          put(wheel,'#171b1f',x+side*.88,.36,z+k);
          put(wheel,'#929499',x+side*.9,.36,z+k,1,.56,.56);
        }
      }
    }else if(kind==='light'){
      put(trunk,'#364850',x,3,z,.67,6,.67);
      put(box,'#405361',x-.66,6,z,1.55,.11,.15);
      put(box,'#fff0b7',x-1.23,5.93,z,.53,.12,.33);
    }else{
      put(trunk,'#715340',x,h*.5-.08,z,1,h+.2,1);
      if(kind==='palm'){
        put(fronds,r>.45?'#467737':'#6d903f',x,h,z,.91,1,.91,r*6);
        if(!lod)put(fronds,'#84a14a',x,h+.03,z,.63,1.15,.63,2+r*6);
      }else{
        for(let i=0;i<(lod?1:6);i++){
          const a=i*2.4,b=i?1.39:0;
          put(crown,['#456e37','#6c923d','#879e46','#517d38'][(i+Math.floor(r*4))%4],
            x+b*Math.sin(a),h-.72+(i?hash2(i,r):1.5),z+b*Math.cos(a),lod?3:1.96,2.05,lod?3:1.8,a);
        }
      }
      if(!lod && z<0)put(box,'#374540',x,.015,z,1.14,.04,1.14);
    }
  }
  for(const [g,items] of batches){
    const mesh=new T.InstancedMesh(g,g===fronds?leaf:g===crown?leaves:base,items.length);
    items.forEach((p,i)=>{mesh.setMatrixAt(i,p.m);mesh.setColorAt(i,p.c);});
    mesh.castShadow=!lod;mesh.receiveShadow=true;group.add(mesh);
  }
  if(cz*CHUNK_SIZE<NORTH+48)pass(group,cx,cz);
}

const road=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
function pass(group:T.Group,cx:number,cz:number){
  const pos:number[]=[],rgb:number[]=[];
  const widths=[-5.7,-5.2,-5.05,-.12,.12,5.05,5.2,5.7];
  for(let z=cz*96-48;z<cz*96+48;z+=3){
    if(z< -1800||z>=NORTH||Math.round(ridgeX(z)/96)!==cx)continue;
    for(let i=0;i<7;i++){
      const c=new T.Color(i===3?'#e6ac36':i%2?'#e8e3c7':'#3d4447');
      for(const k of [0,2,1,1,2,3]){
        const t=z+(k>>1)*3;
        pos.push(ridgeX(t)+widths[i+(k%2)],ridgeY(t)+.19,t);rgb.push(c.r,c.g,c.b);
      }
    }
  }
  if(!pos.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,road);mesh.userData.ownedGeometry=true;mesh.receiveShadow=true;group.add(mesh);
}
