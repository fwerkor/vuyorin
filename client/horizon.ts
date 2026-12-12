import {walls} from './landmark-architecture';
import * as T from 'three';
import {BUILDINGS} from '../shared/city';
import {terrainHeight,CITY_BASE,WORLD_LIMIT} from '../shared/world';
import {landmarkFor,landmarkSolids} from '../shared/landmarks';

// A small resident mesh keeps unloaded terrain from turning into open ocean.
// The detailed tile sits above it. Insets keep the skyline inside the real walls.
export function horizon(scene:T.Scene){
  const terrain=new T.PlaneGeometry(WORLD_LIMIT*2,WORLD_LIMIT*2,246,246).rotateX(-Math.PI/2);
  const pos=terrain.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),h=terrainHeight(x,z);
    pos.setY(i,h-(h===CITY_BASE?.55:6));
    const color=new T.Color(h>160?'#9ea6a7':h>68?'#56645c':h===CITY_BASE?'#858680':'#526c4d');
    colors.push(color.r,color.g,color.b);
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
  scene.add(new T.Mesh(terrain,new T.MeshLambertMaterial({vertexColors:true})));
  const items=BUILDINGS.flatMap(b=>{
    if(landmarkFor(b))return landmarkSolids(b).map(s=>({...s,w:s.w*(s.kind==='box'?.92:.66),d:s.d*(s.kind==='box'?.92:.66)}));
    return [{x:b.x,y:CITY_BASE+b.h/2,z:b.z,w:b.w-.5,d:b.d-.5,h:b.h}];
  });
  const distant=new T.MeshLambertMaterial({map:walls[0].map});
  distant.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 dims=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
      vMapUv=uv*vec2(abs(normal.x)>.5?dims.z:dims.x,dims.y)/13.8;
    `);
  };
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),distant,items.length);
  items.forEach((s,i)=>{
    mesh.setMatrixAt(i,new T.Matrix4().makeScale(s.w,s.h-.2,s.d).setPosition(s.x,s.y,s.z));
    mesh.setColorAt(i,new T.Color(s.h>45?'#ffffff':s.x< -336?'#ffccb0':'#d9e0e3'));
  });
  scene.add(mesh);
}
