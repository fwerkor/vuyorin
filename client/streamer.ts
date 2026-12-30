import * as THREE from 'three';
import { CHUNK_SIZE,SPAWN } from '../shared/world';
import {LAKE} from '../shared/frontier';
import { withinWorld, type TerrainRequest } from './terrain-data';
import { generateChunk, type LoadedChunk } from './chunk';
import { makeCityChunk } from './city';
import { makeScenery } from './scenery';
import {frontierChunk} from './frontier';
import {ecologyChunk} from './ecology';
import {meshGround} from './terrain-height';
import {batchStaticMeshes} from './static-batches';
import {groundDetailChunk} from './ground-detail';

const rings=[2,4,7];
const terrainDetail={value:1};
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:.015,side:THREE.FrontSide});
// World-space mineral/soil variation adds close-range structure without bitmap assets.
material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 groundWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    groundWorld=(modelMatrix*vec4(transformed,1.)).xyz;
  `);
  shader.fragmentShader=`
    varying vec3 groundWorld;
    uniform float terrainDetail;
    float groundHash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    float groundNoise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(groundHash(i),groundHash(i+vec2(1,0)),u.x),mix(groundHash(i+vec2(0,1)),groundHash(i+1.),u.x),u.y);}
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(terrainDetail>.5){
    float grit=groundNoise(groundWorld.xz*18.);
    float grain=groundHash(floor(groundWorld.xz*62.));
    float soilPatch=groundNoise(groundWorld.xz*.45);
    float detail=1.-smoothstep(.06,.75,length(fwidth(groundWorld.xz)));
    diffuseColor.rgb*=.82+soilPatch*.23+((grit-.5)*.22+(grain-.5)*.09)*detail;
    float slope=1.-abs(normalize(vNormal).y);
    float strata=.94+.06*sin(groundWorld.y*3.1+groundNoise(groundWorld.xz*.21)*2.);
    diffuseColor.rgb*=mix(1.,strata,smoothstep(.1,.7,slope));
    }
  `);
  shader.uniforms.terrainDetail=terrainDetail;
};
interface Tile { group:THREE.Group; geometry:THREE.BufferGeometry; lod:number }
export class WorldStreamer {
  private tiles=new Map<string,Tile>();
  private wanted=new Map<string,TerrainRequest>();
  private pending=new Map<string,TerrainRequest>();
  private worker:Worker | null=null;
  private dirty=true;
  private centerX=Infinity;
  private centerZ=Infinity;
  private lastRefresh=0;
  private frame=0;
  private failed=new Map<string,number>();
  private previewMode=false;
  private scenic=false;
  private quality:'low'|'balanced'|'high'='balanced';

  constructor(private scene:THREE.Scene){
    // Worker preparation starts before the first expensive GPU draw.
    if(typeof Worker!=='undefined'){
      this.worker=new Worker(new URL('./terrain.worker.ts',import.meta.url),{type:'module'});
      this.worker.onmessage=(event:MessageEvent<LoadedChunk|{key:string;error:string}>)=>{
        if('error' in event.data){
          this.pending.delete(event.data.key);
          this.failed.set(event.data.key,performance.now());
          console.warn('World chunk not available',event.data.key,event.data.error);
        } else {
          this.accept(event.data);
          if(this.pending.size<4)this.pump();
        }
      };
      this.worker.onerror=(e)=>{console.error('Terrain worker error',e.message);this.worker?.terminate();this.worker=null;this.pending.clear();};
    }
  }
  setQuality(tier:'low'|'balanced'|'high'){
    this.quality=tier;terrainDetail.value=tier==='low'?0:1;this.dirty=true;
  }
  stats(){return {loaded:this.tiles.size,waiting:this.pending.size,target:this.wanted.size};}
  get failedChunks(){return this.failed.size;}
  visibleGroups(){return [...this.tiles.values()].map(t=>t.group);}
  configure(x:number,z:number){this.needs(x,z);}
  preview(scenic=false){this.previewMode=true;this.scenic=scenic;this.configure(SPAWN.x,SPAWN.z);}
  previewAt(x:number,z:number){this.dirty=true;this.configure(x,z);}
  enter(){this.previewMode=false;this.dirty=true;}
  private needs(x:number,z:number){
    if(this.pending.size&&this.previewMode&&!this.scenic)return;
    const cx=Math.round(x/CHUNK_SIZE),cz=Math.round(z/CHUNK_SIZE);
    if(cx===this.centerX&&cz===this.centerZ&&!this.dirty)return;
    this.centerX=cx;this.centerZ=cz;this.dirty=false;
    this.wanted.clear();
    for(let dz=-rings[2];dz<=rings[2];dz++)for(let dx=-rings[2];dx<=rings[2];dx++){
      const distanceLimit=this.quality==='low'?5:rings[2];
      const dist=Math.hypot(dx,dz);
      if(dist>((this.previewMode&&!this.scenic)?1.6:distanceLimit)||!withinWorld(cx+dx,cz+dz))continue;
      const lod=dist<=(this.quality==='low'?1:rings[0])?0:dist<=(this.previewMode&&!this.scenic?1:this.quality==='low'?3:rings[1])?1:2;
      const px=cx+dx,pz=cz+dz,key=px+','+pz;
      const nearLake=Math.hypot((px*CHUNK_SIZE-LAKE.x)/1.1,pz*CHUNK_SIZE-LAKE.z)<1050;
      if(nearLake&&lod===2)this.wanted.set(key,{key,cx:px,cz:pz,lod:1});
      else this.wanted.set(key,{key,cx:px,cz:pz,lod});
    }
    for(const [key,tile] of this.tiles){
      if(this.wanted.has(key))continue;
      this.release(tile);
      this.tiles.delete(key);
    }
  }
  private accept(result:LoadedChunk){
    const pending=this.pending.get(result.key);
    this.pending.delete(result.key);
    const wanted=this.wanted.get(result.key);
    if(!pending||!wanted||pending.lod!==result.lod||wanted.lod!==result.lod)return;
    const existing=this.tiles.get(result.key);
    if(existing&&existing.lod===result.lod)return;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(result.positions,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(result.colors,3));
    geometry.setIndex(new THREE.BufferAttribute(result.indices,1));
    geometry.computeVertexNormals();
    const terrain=new THREE.Mesh(geometry,material);
    terrain.position.set(result.cx*CHUNK_SIZE,0,result.cz*CHUNK_SIZE);
    terrain.receiveShadow=true;
    const group=new THREE.Group();
    group.add(terrain);
    const ground=meshGround(result,{key:result.key,cx:result.cx,cz:result.cz,lod:result.lod});
    if(result.lod!==2){
      group.add(makeScenery(result.trees,result.rocks,this.quality==='low'?Math.min(2,result.lod+1):result.lod,ground));
    }
    if(result.cz< -19){
      group.add(frontierChunk(result.cx,result.cz,result.lod,ground));
      if(this.quality!=='low'&&result.lod<2)group.add(ecologyChunk(result.cx,result.cz,result.lod,ground));
      group.add(groundDetailChunk(result.cx,result.cz,result.lod,ground));
    }else group.add(makeCityChunk(result.cx,result.cz,result.lod));
    if(existing)this.release(existing);
    batchStaticMeshes(group);
    this.scene.add(group);
    this.tiles.set(result.key,{group,geometry,lod:result.lod});
  }
  private release(tile:Tile){
    this.scene.remove(tile.group);
    tile.group.traverse(node=>{
      if(!(node instanceof THREE.Mesh))return;
      if(node instanceof THREE.InstancedMesh){
        node.dispose();
      }else if(!node.userData.ownedGeometry){
        // Primitive geometry belongs to this tile; module-level instanced assets are shared.
        node.geometry.dispose();
      }
      if(node.userData.ownedGeometry)node.geometry.dispose();
      if(node.userData.ownedMaterial){
        const mat=node.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();mat.dispose();
      }
    });
    tile.geometry.dispose();
  }
  update(x:number,z:number,time:number) {
    if(this.previewMode&&!this.scenic&&this.tiles.size===this.wanted.size&&this.pending.size===0)return;
    this.frame++;
    this.needs(x,z);
    if(time-this.lastRefresh<24)return;
    this.lastRefresh=time;
    this.pump();
  }
  private pump(){
    const time=performance.now();
    const cx=this.centerX,cz=this.centerZ;
    const tasks=[...this.wanted.values()].filter(r=>{
      const old=this.tiles.get(r.key);
      return (!old||old.lod!==r.lod)&&!this.pending.has(r.key) &&
        (!this.failed.has(r.key)||time-this.failed.get(r.key)!>15000);
    });
    tasks.sort((a,b)=>{
      const da=Math.hypot(a.cx-cx,a.cz-cz),db=Math.hypot(b.cx-cx,b.cz-cz);
      return da-db;
    });
    const room=Math.max(0,7-this.pending.size);
    for(const task of tasks.slice(0,room)){
      this.pending.set(task.key,task);
      if(this.worker) this.worker.postMessage(task);
      else Promise.resolve().then(()=>this.accept(generateChunk(task)))
        .catch(e=>{this.pending.delete(task.key);this.failed.set(task.key,performance.now());console.warn(e);});
    }
  }
}
