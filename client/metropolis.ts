import * as T from 'three';
import network from '../shared/roads.json';
import regions from '../shared/regions.json';
import {BUILDINGS} from '../shared/city';
import {CITY_BASE,hash2} from '../shared/world';

const loader=new T.TextureLoader();
const materials=new Map<string,T.MeshStandardMaterial>();
export function surface(id:string){
  let mat=materials.get(id);
  if(mat)return mat;
  const map=loader.load('/royale/'+id+'-Diffuse.jpg');
  const normalMap=loader.load('/royale/'+id+'-nor_gl.jpg');
  for(const tex of [map,normalMap]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  }
  map.colorSpace=T.SRGBColorSpace;
  mat=new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.53,.53),roughness:.81,side:T.DoubleSide});
  materials.set(id,mat);return mat;
}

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
function streets(scene:T.Scene){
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

const shellMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
shellMaterial.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 pane;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npane=uv;');
  s.fragmentShader='varying vec2 pane;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(pane.y>=0.){
      vec2 st=fract(pane);
      float light=fract(sin(dot(floor(pane),vec2(8.5,51.87)))*4562.);
      if(st.x>.13&&st.x<.87&&st.y>.19&&st.y<.85)
        diffuseColor.rgb=mix(vec3(.048,.079,.11),vec3(.25,.36,.45),light*.5+st.y*.42);
      if(st.y<.045)diffuseColor.rgb*=.65;
    }`);
};
function silhouettes(scene:T.Scene){
  const batches=new Map<number,ShapeBatch>();
  for(const b of BUILDINGS){
    if(!b.rings.length)continue;
    let a=batches.get(b.region);if(!a){a=new ShapeBatch();batches.set(b.region,a);}
    const tint=new T.Color(['#abaaa2','#d6caba','#b5a08e','#9da9ac','#dfd4bc','#a18f88'][Math.floor(b.seed*6)]);
    for(const p of b.rings){
      const bottom=CITY_BASE,top=bottom+b.h;
      for(let i=0;i<p.length;i+=2){
        const x=p[i],z=p[i+1],X=p[(i+2)%p.length],Z=p[(i+3)%p.length];
        const n=Math.max(1,Math.round(Math.hypot(x-X,z-Z)/(2.3+b.seed)));
        for(const k of [0,2,1,1,2,3])a.triangle(k&1?X:x,k<2?bottom:top,k&1?Z:z,k&1?n:0,k<2?0:b.floors,tint);
      }
      const start=a.uv.length;
      a.polygon([p],top,tint);
      for(let i=start+1;i<a.uv.length;i+=2)a.uv[i]=-1;
    }
  }
  const proxies=new Map<number,T.Mesh>();
  for(const [id,b] of batches){
    const mesh=b.mesh(shellMaterial);mesh.castShadow=id===-1;proxies.set(id,mesh);scene.add(mesh);
  }
  return proxies;
}

async function decode(id:number){
  const res=await fetch('/royale/'+id+'.vyr');
  if(!res.ok||!res.body)throw Error('city tile '+id);
  const bytes=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const v=new DataView(bytes),group=new T.Group();
  for(let i=0;i<bytes.byteLength;){
    const count=v.getUint32(i,true),length=v.getUint32(i+4,true);i+=8;
    const raw=new Int16Array(bytes,i,count*5);i+=count*10;
    const pos=new Float32Array(count*3),uv=new Float32Array(count*2);
    for(let j=0;j<count;j++){
      for(let k=0;k<3;k++)pos[j*3+k]=raw[j*5+k]/25;
      uv[j*2]=raw[j*5+3]/32000;uv[j*2+1]=raw[j*5+4]/32000;
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({color:length?'#ffffff':'#bdb8b1',roughness:.73,side:T.DoubleSide});
    if(length){
      const bitmap=await createImageBitmap(new Blob([bytes.slice(i,i+length)],{type:'image/webp'}));
      const tex=new T.Texture(bitmap);tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.needsUpdate=true;
      mat.map=tex;mat.color.setScalar(1.25);
    }
    i+=length+(length&1);
    const mesh=new T.Mesh(g,mat);mesh.receiveShadow=mesh.castShadow=true;group.add(mesh);
  }
  return group;
}
export class Metropolis{
  private proxies:Map<number,T.Mesh>;
  private loaded=new Map<number,T.Group>();
  private pending=new Set<number>();
  private retry=new Map<number,number>();
  private last=0;
  constructor(private scene:T.Scene){
    streets(scene);this.proxies=silhouettes(scene);
  }
  update(x:number,z:number){
    const now=performance.now();if(now-this.last<140)return;this.last=now;
    const list=regions.map(([id,l,n,r,s])=>({id,d:Math.hypot(Math.max(l-x,x-r,0),Math.max(n-z,z-s,0))})).sort((a,b)=>a.d-b.d);
    const keep=new Set(list.slice(0,14).filter(v=>v.d<560).map(v=>v.id));
    for(const [id,group] of this.loaded)if(!keep.has(id)){
      this.scene.remove(group);this.loaded.delete(id);this.proxies.get(id)!.visible=true;
      for(const obj of group.children){
        const mesh=obj as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
        mesh.geometry.dispose();mesh.material.map?.image.close();mesh.material.map?.dispose();mesh.material.dispose();
      }
    }
    for(const {id,d} of list.slice(0,11)){
      if(this.pending.size>=3||d>425)break;
      if(this.loaded.has(id)||this.pending.has(id)||(this.retry.get(id)??0)>now)continue;
      this.pending.add(id);
      void decode(id).then(g=>{
        this.loaded.set(id,g);this.scene.add(g);this.proxies.get(id)!.visible=false;
      }).catch(e=>{this.retry.set(id,performance.now()+30000);console.warn('Using footprint',id,e);})
        .finally(()=>this.pending.delete(id));
    }
  }
}
