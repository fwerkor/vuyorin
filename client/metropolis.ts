import * as T from 'three';
import network from '../shared/roads.json';
import {design,oriented} from '../shared/architecture';
import {designs,drawSection,shops} from './facades';
import {BUILDINGS} from '../shared/city';
import {CITY_BASE} from '../shared/world';

import {surface} from './surfaces';
import {batchStaticMeshes} from './static-batches';
export {surface} from './surfaces';

class ShapeBatch{
  pos:number[]=[];uv:number[]=[];rgb:number[]=[];
  triangle(x:number,y:number,z:number,u:number,v:number,color:T.Color){
    this.pos.push(x,y,z);this.uv.push(u,v);this.rgb.push(color.r,color.g,color.b);
  }
  polygon(p:number[][],y:number,c:T.Color,s=5){
    const points=p.map(r=>{
      const v:T.Vector2[]=[];
      for(let j=0;j<r.length;j+=2)v.push(new T.Vector2(r[j],r[j+1]));
      return v;
    });
    const triangles=T.ShapeUtils.triangulateShape(points[0],points.slice(1)),all=points.flat();
    for(const face of triangles)for(const i of [face[0],face[2],face[1]]){
      const a=all[i];this.triangle(a.x,y,a.y,a.x/s,a.y/s,c);
    }
  }
  mesh(mat:T.Material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));g.computeVertexNormals();
    const m=new T.Mesh(g,mat);m.receiveShadow=true;return m;
  }
}
const chalk=new T.Color('#e9e6cf'),ochre=new T.Color('#f6ae38');
function streets(scene:T.Object3D){
  const paving=new ShapeBatch();
  paving.polygon([[-1088,-1300,1088,-1300,1088,0,-1088,0]],CITY_BASE+.045,chalk,5);
  scene.add(paving.mesh(surface('pavement_02')));
  const line=new ShapeBatch();
  function stroke(x:number,z:number,X:number,Z:number,w:number,c:T.Color){
    const d=Math.hypot(X-x,Z-z);
    if(d<.01)return;
    const u=(Z-z)*w/d*.5,v=(x-X)*w/d*.5;
    for(const i of [0,1,2,2,1,3]){
      const k=i%2?-1:1;
      line.triangle((i<2?x:X)+u*k,CITY_BASE+.163,(i<2?z:Z)+v*k,0,0,c);
    }
  }
  for(const r of network.mark)for(const p of r){
    for(let i=0;i<p.length;i+=2)stroke(p[i],p[i+1],p[(i+2)%p.length],p[(i+3)%p.length],.11,chalk);
  }
  for(const [x,z,X,Z,k] of network.lines)stroke(x,z,X,Z,k?.19:.135,k?ochre:chalk);
  for(const x of [-48,28,104])for(let i=-9;i<=9;i++)
    stroke(x-2.6,-46+i*.94-Math.abs(x-28)*.042,x+2.6,-46+i*.94-Math.abs(x-28)*.042,.43,chalk);
  scene.add(line.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  for(const [paths,key,dy] of [[network.sidewalk,'concrete_tiles_02',.075],[network.lanes,'asphalt_02',.135]] as const){
    const batch=new ShapeBatch();
    for(const p of paths)batch.polygon(p,CITY_BASE+dy,chalk,key==='asphalt_02'?8:4);
    scene.add(batch.mesh(surface(key)));
  }
}

function architecture(scene:T.Object3D){
  const districts=new Map<string,{fronts:ShapeBatch[];units:ShapeBatch[];roofs:ShapeBatch;parts:{matrix:T.Matrix4;color:T.Color}[];simple:T.Matrix4[]}>();
  const region=(x:number,z:number)=>{
    const key=Math.floor(x/220)+','+Math.floor(z/220);
    if(!districts.has(key))districts.set(key,{fronts:designs.map(()=>new ShapeBatch()),units:shops.map(()=>new ShapeBatch()),roofs:new ShapeBatch(),parts:[],simple:[]});
    return districts.get(key)!;
  };
  const stone=new T.Color('#8a857d');
  const base=CITY_BASE+.04;
  const identity=new T.Color('#ffffff');
  for(const b of BUILDINGS){
    if(!b.rings.length)continue;
    const style=design(b),[wall,,,height,edge]=designs[style];
    const tint=new T.Color().setHSL(.05+b.seed*.08,.09+b.seed*.16,.77+b.seed*.22);
    const district=region(b.x,b.z),fronts=district.fronts,units=district.units,roofs=district.roofs,parts=district.parts;
    district.simple.push(new T.Matrix4().makeScale(Math.max(3,b.w),Math.max(3,b.h),Math.max(3,b.d)).setPosition(b.x,base+b.h/2,b.z));
    function box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,yaw=0){
      const matrix=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
      parts.push({matrix,color:new T.Color(color)});
    }
    const top=base+b.h,plinth=b.h>7?4.15:Math.min(3.85,b.h);
    const levels=Math.max(1,Math.round((b.h-plinth)/height));
    let max=0,shop=0;
    for(const r of b.rings)for(let i=0;i<r.length;i+=2){
      const len=Math.hypot(r[i]-r[(i+2)%r.length],r[i+1]-r[(i+3)%r.length]);
      max=Math.max(max,len);
    }
    for(const ring of b.rings){
      const path=oriented(ring);
      roofs.polygon([ring],top,stone);
      for(let j=0;j<path.length;j++){
        const [x,z]=path[j],[X,Z]=path[(j+1)%path.length];
        const len=Math.hypot(X-x,Z-z);if(len<.005)continue;
        const angle=Math.atan2(z-Z,X-x),nx=(z-Z)/len,nz=(X-x)/len;
        const cx=(x+X)/2,cz=(z+Z)/2;
        function strip(y:number,h:number,projection:number,color:string){
          box(cx+nx*projection*.4,y,cz+nz*projection*.4,len,h,projection,color,angle);
        }
        function face(a:ShapeBatch,lo:number,hi:number,u:number,v:number,color:T.Color,start=0,end=1){
          if(hi<=lo)return;
          for(const k of [0,1,2,2,1,3]){
            const fraction=k&1?end:start;
            a.triangle(x+(X-x)*fraction,k<2?lo:hi,z+(Z-z)*fraction,k&1?u:0,k<2?0:v,color);
          }
        }
        const bays=Math.max(1,Math.round(len/designs[style][2]));
        if(len<1.95){
          face(roofs,base,top,0,0,new T.Color(wall));continue;
        }
        const active=len>5.1&&len>=max*.38&&shop<5;
        if(active){
          const first=(Math.floor(b.seed*997)+shop++*5)%shops.length;
          const n=Math.max(1,Math.round(len/10));
          strip(base+plinth-.04,.23,.53,edge);
          for(let q=0;q<n;q++){
            const id=(first+q*7)%shops.length,t=(q+.5)/n;
            const a=x+(X-x)*t,d=z+(Z-z)*t;
            face(units[id],base,base+plinth,1,1,identity,q/n,(q+1)/n);
            if(style!==2&&style!==8&&plinth>3&&id%3!==0){
              box(a+nx*.59,base+2.98,d+nz*.59,len/n-.35,.16,1.23,shops[id][1],angle);
              box(a+nx*1.18,base+2.85,d+nz*1.18,len/n-.35,.22,.08,shops[id][1],angle);
            }
            if(q>0)box(x+(X-x)*q/n,base+plinth*.5,z+(Z-z)*q/n,.35,plinth,.55,edge,angle);
          }
        }else face(fronts[style],base,base+plinth,bays/4,.25,tint);
        face(fronts[style],base+plinth,top,bays/4,levels/4,tint);
        if(len<4)continue;
        strip(top,.37,.54,edge);
        if(b.h>14)strip(top-.55,.18,.38,wall);
        if(style===4||style===9||style===0||style===6){
          for(let k=1;k<levels;k+=style===4?1:3)
            strip(base+plinth+(b.h-plinth)*k/levels,.19,style===4?1.04:.44,edge);
        }else if(style!==2||len>12){
          for(let k=0;k<bays;k+=style===7?1:3){
            const t=(k+.05)/bays;
            box(x+(X-x)*t+nx*.12,(top+base+plinth)/2,z+(Z-z)*t+nz*.12,.29,Math.max(.1,b.h-plinth),.42,edge,angle);
          }
        }
      }
    }
    // Roof profiles over the broadest buildings. Keep narrow lots clear.
    const w=Math.min(b.w,b.d);
    if(w>12&&b.h>7&&b.rings.length===1){
      box(b.x,top+1.25,b.z,w*.31,2.5,w*.26,wall);
      box(b.x,top+2.56,b.z,w*.34,.23,w*.29,edge);
      if(b.h>80){
        const tiers=style===7?5:style===2?1:3;
        for(let t=0;t<tiers;t++){
          const size=w*(.64-t*.093);
          box(b.x,top+2.2+t*4.4,b.z,size,4.4,size,wall);
          box(b.x,top+4.4+t*4.4,b.z,size+.55,.35,size+.55,edge);
        }
        if(style===7||style===5)box(b.x,top+tiers*4.4+7,b.z,.59,14,.59,'#c2b5a3');
      }
    }
  }
  const neutral=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.76});
  const cube=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.67});
  const facadeMaterials=designs.map((_,i)=>drawSection(i));
  const shopMaterials=shops.map((_,i)=>drawSection(i,true));
  for(const [key,district] of districts){
    const [x,z]=key.split(',').map(Number),group=new T.Group();
    group.name='city-district';group.userData.center={x:x*220+110,z:z*220+110};
    const add=(batch:ShapeBatch,m:T.Material)=>{
      if(!batch.pos.length)return;
      const mesh=batch.mesh(m);mesh.castShadow=true;group.add(mesh);
    };
    add(district.roofs,neutral);
    district.fronts.forEach((a,i)=>add(a,facadeMaterials[i]));
    district.units.forEach((a,i)=>add(a,shopMaterials[i]));
    if(district.parts.length){
      const mesh=new T.InstancedMesh(cube,mat,district.parts.length);
      district.parts.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    }
    if(district.simple.length){
      const mesh=new T.InstancedMesh(cube,new T.MeshLambertMaterial({color:'#87908c'}),district.simple.length);
      district.simple.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.visible=false;
      mesh.name='city-simplified';group.add(mesh);
    }
    scene.add(group);
  }
}
export function cityDistricts(city:T.Object3D):{center:{x:number;z:number};detail:T.Object3D;simple:T.Object3D}[]{
  return city.children.filter(child=>child.name==='city-district').map(detail=>{
    const center=detail.userData.center as {x:number;z:number};
    const simple=detail.getObjectByName('city-simplified')!;
    simple.visible=false;
    return {center,detail,simple};
  });
}
export function buildCity(parent:T.Group):T.Group{
  const city=new T.Group();city.name='azure-coast-city';
  streets(city);architecture(city);parent.add(city);batchStaticMeshes(parent);return city;
}
